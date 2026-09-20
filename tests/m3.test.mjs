import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { Worker as NodeWorker } from 'node:worker_threads';
import { inflateSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { buildArtifact } from '../tools/build.mjs';
import { createRenderer } from '../src/core/cached-renderer.js';
import { ByteCache, heightKey } from '../src/core/cache.js';
import { renderOutput, renderChannelPacked } from '../src/core/render.js';
import { inspectChannel } from '../src/core/channels.js';
import { DEFAULTS } from '../src/settings/defaults.js';
import { toRenderParams } from '../src/settings/render-params.js';
import { parseDocument } from '../src/settings/schema.js';
import { WorkerClient } from '../src/worker/client.js';
import { createJobRunner, OUTPUT_MAPS } from '../src/worker/jobs.js';
import { NOISE_GROUPS } from '../src/data/options.js';
import { EXAMPLES } from '../src/data/examples.js';
import { EXAMPLE_THUMBNAILS } from '../src/data/example-thumbnails.js';
import { exampleThumbnails } from '../tools/examples.mjs';
import { encodePng } from '../src/output/png-bytes.js';

export function decodePng(bytes) {
  const buffer=Buffer.from(bytes);
  assert.deepEqual([...buffer.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  let size,offset=8,idat=[];
  while(offset<buffer.length) {
    const length=buffer.readUInt32BE(offset),type=buffer.toString('ascii',offset+4,offset+8),data=buffer.subarray(offset+8,offset+8+length);
    if(type==='IHDR'){size=data.readUInt32BE(0);assert.equal(data.readUInt32BE(4),size);assert.equal(data[8],8);assert.equal(data[9],6);}
    if(type==='IDAT')idat.push(data);
    offset+=length+12;
  }
  const raw=inflateSync(Buffer.concat(idat)),pixels=new Uint8ClampedArray(size*size*4);
  assert.equal(raw.length,size*(size*4+1));
  for(let y=0;y<size;y++){assert.equal(raw[y*(size*4+1)],0);pixels.set(raw.subarray(y*(size*4+1)+1,(y+1)*(size*4+1)),y*size*4);}
  return {pixels,size};
}

test('Cached render matches uncached sources, maps, blend/filter/RGBA/inversion and Packed', () => {
  const renderer=createRenderer(1024*1024);
  for(const option of NOISE_GROUPS.flatMap(group=>group.options)) {
    const params=toRenderParams({...DEFAULTS,noiseType:option.value,useBlend:true,filterEnabled:true,filterBlurAmt:1,filterSharpenAmt:0.3,channelMode:'rgba',invert:true,seamless:true});
    for(const outputType of OUTPUT_MAPS.filter(map=>map!=='packed')) {
      const p={...params,outputType};
      assert.deepEqual(renderer.render(p,16),renderOutput(p,16),`${option.value}/${outputType}`);
      assert.deepEqual(renderer.render(p,16),renderOutput(p,16));
    }
    assert.deepEqual(renderer.render(params,16,true),renderChannelPacked(params,16,params.packChannels));
  }
});

test('Cache reuses height across maps, invalidates source/filter/size/strength and obeys byte limit', () => {
  const renderer=createRenderer(4096),p=toRenderParams(DEFAULTS);
  renderer.render(p,8);const before=renderer.cache.hits;
  renderer.render({...p,outputType:'normal'},8);assert.ok(renderer.cache.hits>before);
  assert.equal(heightKey(p,8),heightKey({...p,normalStrength:20,outputType:'ao',invert:true},8));
  for(const changed of [{...p,seed:53},{...p,filters:{enabled:true,blur:3}},{...p,blendParams:{layer2:{seed:44}},useBlend:true}])assert.notEqual(heightKey(p,8),heightKey(changed,8));
  assert.notEqual(heightKey(p,8),heightKey(p,16));
  for(const strength of [1,8,15]) {
    const params={...p,outputType:'normal',normalStrength:strength};
    assert.deepEqual(renderer.render(params,8),renderOutput(params,8));
  }
  const cache=new ByteCache(16);
  cache.memo('a',()=>new Uint8Array(12));cache.memo('b',()=>new Uint8Array(12));
  assert.equal(cache.entries.has('a'),false);assert.equal(cache.bytes,12);
  cache.memo('large',()=>new Uint8Array(32));assert.equal(cache.entries.has('large'),false);
  assert.ok(cache.bytes<=cache.limit);
});

test('ZIP contains selected PNGs, snapshot project, explicit channels; PNG preserves full RGBA/inversion', () => {
  const runner=createJobRunner();
  const settings={...DEFAULTS,textureName:'../test',resolution:'256',channelMode:'rgba',invert:true,useChannelPack:true,packInvG:true};
  const statuses=[];
  const result=runner.run({kind:'zip',settings,maps:OUTPUT_MAPS},status=>statuses.push(status));
  const files=unzipSync(result.bytes);
  assert.equal(Object.keys(files).length,9);
  assert.ok(Object.keys(files).every(name=>!name.includes('/')));
  assert.deepEqual(parseDocument(new TextDecoder().decode(files['project.json'])).settings,settings);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(files['manifest.json'])).maps,OUTPUT_MAPS);
  for(const map of OUTPUT_MAPS) {
    const png=Object.entries(files).find(([name])=>name.includes(`_${map}_`))[1];
    const decoded=decodePng(png),params=toRenderParams(settings);
    assert.equal(decoded.size,256);
    assert.deepEqual(decoded.pixels,map==='packed'?renderChannelPacked(params,256,params.packChannels):renderOutput({...params,outputType:map},256));
  }
  assert.ok(statuses.every((status,index)=>!index||status.done>statuses[index-1].done));
  assert.deepEqual(runner.run({kind:'zip',settings,maps:OUTPUT_MAPS}).bytes,result.bytes,'ZIP bytes deterministic');
  for(const maps of [[],['bad'],['height','height']])assert.throws(()=>runner.run({kind:'zip',settings,maps}));
});

test('PNG encoder preserves 256/512/1024/2048 dimensions and alpha with independent zlib decoder', () => {
  for(const size of [256,512,1024,2048]) {
    const pixels=new Uint8ClampedArray(size*size*4);
    for(let offset=0;offset<pixels.length;offset+=4){pixels[offset]=(offset/4)%255;pixels[offset+1]=91;pixels[offset+2]=178;pixels[offset+3]=(offset/4)%197;}
    const decoded=decodePng(encodePng(pixels,size));
    assert.equal(decoded.size,size);assert.deepEqual(decoded.pixels,pixels);
  }
});

test('Channel inspection keeps source pixels and makes alpha inspection opaque', () => {
  const pixels=new Uint8ClampedArray([1,2,3,4,11,12,13,14]);
  assert.deepEqual(inspectChannel(pixels,'a'),new Uint8ClampedArray([4,4,4,255,14,14,14,255]));
  assert.deepEqual([...pixels],[1,2,3,4,11,12,13,14]);
  assert.equal(inspectChannel(pixels,'rgba'),pixels);
  assert.throws(()=>inspectChannel(pixels,'unknown'));
});

test('Examples, embedded thumbnails and saved projects derive from the same settings', async () => {
  assert.equal(EXAMPLES.length,5);
  assert.deepEqual(EXAMPLE_THUMBNAILS,exampleThumbnails());
  for(const item of EXAMPLES) {
    const text=await fs.readFile(new URL(`../validation/m3/examples/${item.id}.json`,import.meta.url),'utf8');
    assert.deepEqual(parseDocument(text).settings,item.settings);
    const image=await fs.readFile(new URL(`../validation/m3/examples/${item.id}.png`,import.meta.url));
    assert.deepEqual(decodePng(image).pixels,renderOutput(toRenderParams(item.settings),256));
  }
});

test('Bundled Worker runs in actual Node threads: transfer copy, cancel heavy work, retry and errors', async () => {
  const {workerSource}=await buildArtifact();
  let created=0;
  const factory=()=>{
    created++;
    const thread=new NodeWorker(`const {parentPort}=require('node:worker_threads');globalThis.self={postMessage:(data,transfer)=>parentPort.postMessage(data,transfer)};${workerSource}\nparentPort.on('message',data=>self.onmessage({data}));`,{eval:true});
    const adapter={postMessage:data=>thread.postMessage(data),terminate:()=>thread.terminate()};
    thread.on('message',data=>adapter.onmessage?.({data}));thread.on('error',error=>adapter.onerror?.({message:error.message}));return adapter;
  };
  const client=new WorkerClient(factory,15000);
  try {
    const settings={...DEFAULTS,seed:89},job={kind:'preview',settings,size:96};
    const first=await client.request(job),second=await client.request(job);
    assert.equal(created,1,'idle worker reused');
    assert.deepEqual(first.pixels,renderOutput(toRenderParams(settings),96));
    assert.deepEqual(second.pixels,first.pixels,'transferred output must not detach cached pixels');
    const heavy=client.request({kind:'png',settings:{...DEFAULTS,noiseType:'domainWarp',resolution:'2048',warpIterations:5,octaves:10},maps:['ao']});
    const rejected=assert.rejects(heavy,{name:'AbortError'});
    await new Promise(resolve=>setTimeout(resolve,20));client.cancel();await rejected;
    assert.deepEqual((await client.request(job)).pixels,first.pixels);assert.equal(created,2);
    await assert.rejects(client.request({...job,size:17}),/해상도/);
    assert.deepEqual((await client.request(job)).pixels,first.pixels);assert.equal(created,3);
  }finally{client.dispose();}
});

test('Worker client ignores late results, times out, propagates startup failures and retries', async () => {
  const workers=[];
  const factory=()=>{const worker={postMessage(data){this.request=data;},terminate(){this.terminated=true;}};workers.push(worker);return worker;};
  const client=new WorkerClient(factory,50);
  try {
    const first=client.request({});const rejected=assert.rejects(first,{name:'AbortError'});
    const old=workers[0],oldHandler=old.onmessage;
    const second=client.request({});await rejected;
    oldHandler({data:{id:old.request.id,type:'result',result:'stale'}});
    workers[1].onmessage({data:{id:workers[1].request.id,type:'result',result:'latest'}});
    assert.equal(await second,'latest');assert.ok(old.terminated);
    await assert.rejects(client.request({}),/제한 시간/);
    const failed=new WorkerClient(()=>{throw Error('Worker blocked');});
    await assert.rejects(failed.request({}),/blocked/);failed.dispose();
  } finally {client.dispose();}
});
