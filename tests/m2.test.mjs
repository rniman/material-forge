import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/settings/defaults.js';
import { createHistory, historyReducer, HISTORY_LIMIT } from '../src/settings/history.js';
import { createDocument, applyDocument, MAX_DOCUMENT_BYTES } from '../src/settings/schema.js';
import { readPresets, writePresets, presetSettings } from '../src/settings/preset-storage.js';
import { parseNumericInput } from '../src/settings/numeric.js';
import { downloadSettings, readSettingsFile } from '../src/output/settings-file.js';
import { renderOutput } from '../src/core/render.js';
import { toRenderParams } from '../src/settings/render-params.js';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';

test('Five M0 recipes restored through JSON/history preserve 25 reference map hashes at 256px', async () => {
  const fixtures=JSON.parse(await fs.readFile(new URL('../validation/m0/cases.json',import.meta.url),'utf8'));
  const reference=JSON.parse(await fs.readFile(new URL('../validation/m0/reference/report.json',import.meta.url),'utf8'));
  for(const item of fixtures.cases) {
    const document=await readSettingsFile({size:0,text:async()=>JSON.stringify({format:"material-forge",formatVersion:1,generatorVersion:"nf-v3-m0",kind:"project",settings:item.settings})});
    const restored=historyReducer(createHistory(DEFAULTS),{type:'replace',value:applyDocument(DEFAULTS,document)}).present;
    for(const kind of ['height','normal','ao','curvature','edge']) {
      const pixels=renderOutput({...toRenderParams(restored),outputType:kind},256);
      const expected=reference.outputs.find(output=>output.id===item.id&&output.size===256&&output.kind===kind);
      assert.equal(createHash('sha256').update(pixels).digest('hex'),expected.rgbaSha256,`${item.id}/${kind}`);
    }
  }
});

test('History groups a drag and multi-field event; undo, redo, branching, no-op and limit', () => {
  let state=createHistory(DEFAULTS);
  const drag={};
  for(const scale of [8,10,13]) state=historyReducer(state,{type:'patch',value:{scale},group:drag});
  assert.equal(state.past.length,1);
  assert.equal(state.present.scale,13);
  state=historyReducer(state,{type:'undo'});
  assert.deepEqual(state.present,DEFAULTS);
  state=historyReducer(state,{type:'redo'});
  assert.equal(state.present.scale,13);
  const event={};
  state=historyReducer(state,{type:'patch',value:{seed:81},group:event});
  state=historyReducer(state,{type:'patch',value:{useBlend:true},group:event});
  assert.equal(state.past.length,2);
  state=historyReducer(state,{type:'undo'});
  assert.equal(state.present.seed,DEFAULTS.seed);
  assert.equal(state.present.useBlend,false);
  state=historyReducer(state,{type:'patch',value:{seed:90}});
  assert.equal(state.future.length,0);
  assert.equal(historyReducer(state,{type:'patch',value:{seed:90}}),state);
  assert.throws(()=>historyReducer(state,{type:'patch',value:{seed:Infinity}}));
  for(let seed=100;seed<250;seed++)state=historyReducer(state,{type:'patch',value:{seed}});
  assert.equal(state.past.length,HISTORY_LIMIT);
  const start=state.present.scale, back={};
  state=historyReducer(state,{type:'patch',value:{scale:17},group:back});
  state=historyReducer(state,{type:'patch',value:{scale:start},group:back});
  assert.equal(state.present.scale,start);
  assert.notDeepEqual(state.past.at(-1),state.present);
});

test('JSON file roundtrip restores pixels; partial preset keeps omitted values; failures are atomic', async () => {
  const source={...DEFAULTS,seed:812,useBlend:true,textureName:'복원',resolution:'512'};
  const text=JSON.stringify(createDocument(source));
  const document=await readSettingsFile({size:Buffer.byteLength(text),text:async()=>text});
  let state=createHistory(DEFAULTS);
  state=historyReducer(state,{type:'replace',value:current=>applyDocument(current,document)});
  assert.deepEqual(state.present,source);
  assert.deepEqual(renderOutput(toRenderParams(state.present),32),renderOutput(toRenderParams(source),32));
  assert.deepEqual(historyReducer(state,{type:'undo'}).present,DEFAULTS);
  const recipe=presetSettings(source);
  assert.ok(!('textureName' in recipe)&&!('resolution' in recipe));
  const applied=applyDocument({...DEFAULTS,textureName:'keep',resolution:'2048'},createDocument(recipe,'preset'));
  assert.equal(applied.textureName,'keep');
  assert.equal(applied.resolution,'2048');
  for(const input of ['bad','null',JSON.stringify({...document,formatVersion:99}),JSON.stringify({...document,settings:{seed:'42'}})]) {
    await assert.rejects(readSettingsFile({size:input.length,text:async()=>input}));
    assert.deepEqual(state.present,source);
  }
  await assert.rejects(readSettingsFile({size:MAX_DOCUMENT_BYTES+1,text:()=>{throw Error('must not read');}}),/1MiB/);
  await assert.rejects(readSettingsFile({size:1,text:async()=>{throw Error('read failed');}}),/read failed/);
});

test('Legacy storage preserves entries and key, surfaces corrupt storage and quota failures', () => {
  let raw='{"Legacy":{"seed":73},"Old invalid":{"scale":999}}';
  const storage={getItem(key){assert.equal(key,'nf_presets');return raw;},setItem(key,value){assert.equal(key,'nf_presets');raw=value;}};
  const presets=readPresets(storage);
  assert.equal(presets.Legacy.seed,73);
  assert.equal(presets['Old invalid'].scale,999);
  writePresets(storage,{...presets,New:{seed:22}});
  assert.deepEqual(readPresets(storage)['Old invalid'],{scale:999});
  assert.throws(()=>writePresets({setItem(){throw Error('quota');}},presets),/quota/);
  for(const invalid of ['null','[]','bad','42']){raw=invalid;assert.throws(()=>readPresets(storage));assert.equal(raw,invalid);}
  raw=null;assert.deepEqual(readPresets(storage),{});
});

test('Numeric entry rejects empty, nonfinite, out of range and fractional integer values', () => {
  for(const text of ['',' ','NaN','Infinity','1e309','-0.1','51'])assert.throws(()=>parseNumericInput(text,0,50));
  assert.equal(parseNumericInput('1.23',0,50),1.23);
  assert.equal(parseNumericInput('-2147483648',-2147483648,2147483647,true),-2147483648);
  assert.throws(()=>parseNumericInput('3.4',1,10,true));
  assert.throws(()=>parseNumericInput('2147483648',-2147483648,2147483647,true));
});

test('JSON download builds versioned UTF-8 blob and releases URL even when click fails (mock DOM)', async () => {
  let savedBlob,clicked=0,removed=0,revoked=0,fail=false;
  const environment={Blob,URL:{createObjectURL(blob){savedBlob=blob;return 'blob:settings';},revokeObjectURL(url){assert.equal(url,'blob:settings');revoked++;}},
    setTimeout(fn){fn();},document:{body:{appendChild(){}},createElement(tag){assert.equal(tag,'a');return {click(){assert.equal(this.download,'material-forge-project.json');clicked++;if(fail)throw Error('blocked');},remove(){removed++;}};}}};
  downloadSettings({...DEFAULTS,textureName:'한글'},'project',environment);
  assert.equal(JSON.parse(await savedBlob.text()).settings.textureName,'한글');
  fail=true;assert.throws(()=>downloadSettings(DEFAULTS,'project',environment),/blocked/);
  assert.equal(clicked,2);assert.equal(removed,2);assert.equal(revoked,2);
});
