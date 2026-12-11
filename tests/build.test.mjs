import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildArtifact, root } from '../tools/build.mjs';

test('Single HTML embeds runtime, parses as classic JS and builds reproducibly', async () => {
  const first=await buildArtifact(), second=await buildArtifact();
  assert.equal(first.html,second.html);
  assert.equal(first.workerSource,second.workerSource);
  new vm.Script(first.workerSource);
  assert.match(first.licenses,/fflate 0.8.2/);
  for(const output of Object.values(first.workerMetafile.outputs))assert.ok(output.imports.length===0);
  for (const name of ['material_forge.html', 'noise_forge.html']) {
    assert.equal(await fs.readFile(path.join(root, name), 'utf8'), first.html, `${name} must match the standalone build`);
  }
  assert.match(first.html,/^<!DOCTYPE html>/);
  assert.ok(first.html.indexOf('<meta charset="utf-8">')<1024);
  assert.doesNotMatch(first.html,/<script\b[^>]*\bsrc\s*=|<link\b[^>]*\b(?:href)\s*=|text\/babel|unpkg\.com/);
  assert.doesNotMatch(first.html,/@import\s|url\(\s*['"]?https?:/);
  const scripts=[...first.html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,1);
  new vm.Script(scripts[0][1]); // Syntax only. Does not execute a browser or UI.
  for(const name of ['react 18.3.1','react-dom 18.3.1','scheduler 0.23.2','Permission is hereby granted']) assert.ok(first.html.includes(name));
  assert.ok(Object.keys(first.metafile.inputs).some(p=>p.includes('react-dom')));
});

test('Static React render covers normal, advanced controls and legacy preset labels', async () => {
  await fs.mkdir(path.join(root,'.cache'),{recursive:true});
  const outfile=path.join(root,'.cache/m1-ui-test.cjs');
  await build({stdin:{contents:"export { NoiseForgeFinal } from './src/ui/app.jsx'; export { DEFAULTS } from './src/settings/defaults.js';",resolveDir:root,loader:'jsx'},bundle:true,packages:'external',platform:'node',format:'cjs',jsx:'automatic',outfile});
  const {NoiseForgeFinal,DEFAULTS}=createRequire(import.meta.url)(outfile);
  const initial={...DEFAULTS};
  const savedStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem(key){assert.equal(key,'nf_presets');return '{"Legacy":{"seed":73,"scale":8}}';}}});
  try {
    const defaultMarkup=renderToStaticMarkup(React.createElement(NoiseForgeFinal));
    assert.match(defaultMarkup,/프로젝트 저장/);
    assert.match(defaultMarkup,/실행 취소/);
    assert.match(defaultMarkup,/aria-expanded="false"/);
    assert.doesNotMatch(defaultMarkup,/출력 맵 \(Output Map\)/);
    assert.equal([...defaultMarkup.matchAll(/>Height<\/button>/g)].length,1);
    assert.match(defaultMarkup,/aria-label="출력 맵 선택"/);
    assert.doesNotMatch(defaultMarkup,/Layer 2 Source/);
    assert.match(defaultMarkup,/type="number"/);
    assert.match(defaultMarkup,/role="separator"/);
    assert.match(defaultMarkup,/role="status"/);
    assert.match(defaultMarkup,/출력 취소|미리보기 취소/);
    assert.match(defaultMarkup,/선택 맵 ZIP 저장/);
    assert.match(defaultMarkup,/예제 5개/);
    assert.match(defaultMarkup,/미리보기 채널/);
    assert.equal([...defaultMarkup.matchAll(/<img\b/g)].length,5);
    for (const patch of [{},{useBlend:true,useChannelPack:true,filterEnabled:true,useColorRamp:true},{noiseType:'domainWarp',outputType:'normal'},{noiseType:'worley',outputType:'ao'},{noiseType:'brick',outputType:'curvature'}]) {
      Object.assign(DEFAULTS,initial,patch);
      const markup=renderToStaticMarkup(React.createElement(NoiseForgeFinal,{initialSections:{fbm:false,blend:false,levels:false,filters:false,ramp:false,pack:false,presets:false}}));
      assert.match(markup,/<h2[^>]*>텍스처·마스크 도구<\/h2>/);
      assert.match(markup,/Legacy/);
      assert.match(markup,/material-forge_(?:height|normal|ao|curvature|colorRamp|packed)_/);
      assert.match(markup,/<main\b/);
      const ids=[...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
      assert.equal(ids.length,new Set(ids).size,'Unique ids');
      const labels=[...markup.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map(m=>m[1]);
      for(const id of labels) assert.ok(ids.includes(id),`Label target ${id}`);
      for(const tag of markup.matchAll(/<(?:input|select)\b[^>]*>/g)) {
        const id=tag[0].match(/\bid="([^"]+)"/)?.[1];
        assert.ok(/\baria-label="[^"]+"/.test(tag[0]) || labels.includes(id),`Input name: ${tag[0]}`);
      }
      for(const tag of markup.matchAll(/<button\b[^>]*>/g)) assert.match(tag[0],/type="button"/);
      assert.match(markup,/aria-expanded="true"/);
      assert.match(markup,/role="switch"/);
    }
  } finally {
    Object.assign(DEFAULTS,initial);
    if(savedStorage) Object.defineProperty(globalThis,'localStorage',savedStorage); else delete globalThis.localStorage;
  }
});
