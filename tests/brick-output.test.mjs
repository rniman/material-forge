import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { Worker as NodeWorker } from 'node:worker_threads';
import { unzipSync } from 'fflate';
import { BRICK_PROJECT_DEFAULTS, BRICK_PROJECT_MAX_BYTES, createBrickProject, parseBrickProject, validateBrickProject, validateBrickProjectSettings, equalBrickProjectSettings } from '../src/settings/brick-project.js';
import { BRICK_MAPS } from '../src/settings/brick-workspace.js';
import { createDocument, parseDocument } from '../src/settings/schema.js';
import { DEFAULTS } from '../src/settings/defaults.js';
import { createHistory, historyReducer } from '../src/settings/history.js';
import { generateBrickMaterial } from '../src/core/materials/brick-maps.js';
import { readBrickProjectFile, downloadBrickProject } from '../src/output/brick-project-file.js';
import { BrickFileSession } from '../src/output/brick-file-session.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { WorkerClient, abortError } from '../src/worker/client.js';
import { buildArtifact } from '../tools/build.mjs';

function decodePng(bytes) {
  const buffer = Buffer.from(bytes), chunks = [];
  assert.deepEqual([...buffer.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  const size = buffer.readUInt32BE(16);
  assert.equal(buffer.readUInt32BE(20), size); assert.equal(buffer[24], 8); assert.equal(buffer[25], 6);
  for (let offset = 8; offset < buffer.length;) {
    const length = buffer.readUInt32BE(offset);
    if (buffer.toString('ascii', offset + 4, offset + 8) === 'IDAT') chunks.push(buffer.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks)), pixels = new Uint8ClampedArray(size * size * 4);
  assert.equal(rows.length, size * (size * 4 + 1));
  for (let y = 0; y < size; y++) { const start = y * (size * 4 + 1); assert.equal(rows[start], 0); pixels.set(rows.subarray(start + 1, start + 1 + size * 4), y * size * 4); }
  return { size, pixels };
}
const text = bytes => new TextDecoder().decode(bytes);
const file = document => { const content = JSON.stringify(document); return { size: Buffer.byteLength(content), text: async () => content }; };
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

test('Brick project is a strict versioned full document, distinct from texture JSON; omitted settings use defaults', () => {
  const document = createBrickProject();
  assert.deepEqual(document.settings, BRICK_PROJECT_DEFAULTS);
  assert.deepEqual(parseBrickProject(JSON.stringify(document)), document);
  assert.deepEqual(validateBrickProject({ ...document, settings: {} }).settings, BRICK_PROJECT_DEFAULTS);
  assert.throws(() => parseBrickProject(JSON.stringify(createDocument(DEFAULTS))), /벽돌 재질 프로젝트/);
  assert.throws(() => parseDocument(JSON.stringify(document)));
  for (const patch of [{ formatVersion: 3 }, { generatorVersion: 'future' }, { geometryVersion: 'future' }, { material: 'stone' }, { kind: 'preset' }, { extra: true }, { settings: null }, { settings: { output: null } }, { settings: { output: { resolution: '1024' } } }, { settings: { output: { resolution: 4096 } } }, { settings: { output: { maps: ['height', 'height'] } } }, { settings: { output: { maps: ['unknown'] } } }, { settings: { output: { name: 'x'.repeat(257) } } }, { settings: { geometry: { rows: 3 } } }, { settings: { mapSettings: { brickColor: 'red' } } }]) {
    assert.throws(() => validateBrickProject({ ...document, ...patch }));
  }
  assert.throws(() => parseBrickProject('not JSON'));
  assert.throws(() => parseBrickProject(' '.repeat(BRICK_PROJECT_MAX_BYTES + 1)));
  assert.throws(() => parseBrickProject('한'.repeat(BRICK_PROJECT_MAX_BYTES / 2)));
  assert.deepEqual(createBrickProject({ output: { maps: [] } }).settings.output.maps, []);
});

test('Project restore reproduces all five maps, includes output metadata and remains one undoable replacement', () => {
  const source = createBrickProject({ geometry: { seed: 812, damage: 0.8 }, mapSettings: { normalY: 'down', brickColor: '#123456' }, output: { name: '복원', resolution: 512, maps: ['ao', 'normal'] } });
  const restored = parseBrickProject(JSON.stringify(source));
  let state = createHistory({ geometry: { seed: 99 }, output: { name: '이전', resolution: 256 } }, validateBrickProjectSettings);
  const previous = state.present;
  state = historyReducer(state, { type: 'replace', value: restored.settings }, validateBrickProjectSettings, equalBrickProjectSettings);
  assert.deepEqual(state.present, source.settings);
  assert.deepEqual(generateBrickMaterial(state.present.geometry, 96, state.present.mapSettings).maps, generateBrickMaterial(source.settings.geometry, 96, source.settings.mapSettings).maps);
  assert.equal(state.past.length, 1);
  assert.equal(historyReducer(state, { type: 'undo' }, validateBrickProjectSettings, equalBrickProjectSettings).present, previous);
  assert.equal(historyReducer(state, { type: 'patch', value: structuredClone(state.present) }, validateBrickProjectSettings, equalBrickProjectSettings), state);
});

test('Project file reads reject size/read/parse failures; JSON download validates and cleans up on browser errors', async () => {
  await assert.rejects(readBrickProjectFile({ size: BRICK_PROJECT_MAX_BYTES + 1, text() { throw Error('must not read'); } }), /1MiB/);
  await assert.rejects(readBrickProjectFile({ size: 0, text: async () => { throw Error('read failure'); } }), /read failure/);
  await assert.rejects(readBrickProjectFile({ size: 0, text: async () => ' '.repeat(BRICK_PROJECT_MAX_BYTES + 1) }), /1MiB/);
  assert.deepEqual(await readBrickProjectFile(file(createBrickProject())), createBrickProject());
  let blob, filename, removed = 0, revoked = 0, fail = false;
  const environment = { Blob, URL: { createObjectURL(value) { blob = value; return 'blob:test'; }, revokeObjectURL() { revoked++; } }, setTimeout(fn) { fn(); },
    document: { body: { appendChild() {} }, createElement() { return { set download(value) { filename = value; }, click() { if (fail) throw Error('blocked download'); }, remove() { removed++; } }; } } };
  downloadBrickProject({ output: { name: '../복원' } }, environment);
  assert.ok(!filename.includes('/') && filename.endsWith('-project.json'));
  assert.equal(parseBrickProject(await blob.text()).settings.output.name, '../복원');
  assert.equal(removed, 1); assert.equal(revoked, 1);
  fail = true;
  assert.throws(() => downloadBrickProject({}, environment), /blocked download/);
  assert.equal(removed, 2); assert.equal(revoked, 2);
});

test('Material PNG exports each selected map from project settings as exact opaque RGBA at output resolution', () => {
  const settings = createBrickProject({ geometry: { seed: 73 }, mapSettings: { normalY: 'down' }, output: { name: '../name', resolution: 256, maps: [] } }).settings;
  const expected = generateBrickMaterial(settings.geometry, 256, settings.mapSettings).maps;
  const runner = createJobRunner();
  for (const map of BRICK_MAPS) {
    const result = runner.run({ kind: 'material-png', document: createBrickProject(settings), map });
    assert.equal(result.type, 'image/png'); assert.ok(!result.filename.includes('/'));
    assert.ok(result.filename.includes(`_${map}_256x256_s73.png`));
    assert.deepEqual(decodePng(result.bytes), { size: 256, pixels: expected[map] });
  }
});

test('ZIP contains selected exact PNGs, restorable project, explicit color/normal metadata and an immutable start snapshot', () => {
  const runner = createJobRunner(), document = structuredClone(createBrickProject({ output: { resolution: 256, name: '../brick', maps: ['ao', 'baseColor', 'normal'] }, mapSettings: { normalY: 'down' } }));
  const original = structuredClone(document), statuses = [];
  const result = runner.run({ kind: 'material-zip', document }, status => {
    statuses.push(status);
    if (status.done === 0) { document.settings.geometry.seed = 999; document.settings.output.maps = ['height']; }
  });
  const files = unzipSync(result.bytes), project = parseBrickProject(text(files['project.json']));
  assert.deepEqual(project, original);
  assert.equal(Object.keys(files).length, 5);
  assert.ok(Object.keys(files).every(name => !name.includes('/')));
  const manifest = JSON.parse(text(files['manifest.json']));
  assert.deepEqual(manifest.maps, ['ao', 'baseColor', 'normal']);
  assert.equal(manifest.size, 256); assert.equal(manifest.metallic, 0);
  assert.equal(manifest.files.baseColor.colorSpace, 'srgb');
  assert.equal(manifest.files.normal.positiveY, 'image-down');
  assert.equal(manifest.files.ao.colorSpace, 'linear');
  const expected = generateBrickMaterial(project.settings.geometry, 256, project.settings.mapSettings).maps;
  for (const map of manifest.maps) assert.deepEqual(decodePng(files[manifest.files[map].filename]).pixels, expected[map]);
  assert.ok(statuses.every((status, index) => !index || status.done > statuses[index - 1].done));
  assert.equal(statuses.at(-1).done, statuses.at(-1).total);
  assert.deepEqual(runner.run({ kind: 'material-zip', document: original }).bytes, result.bytes);
  const all = unzipSync(runner.run({ kind: 'material-zip', document: createBrickProject({ output: { resolution: 256 } }) }).bytes);
  assert.equal(Object.keys(all).length, 7);
});

test('Export validation rejects empty ZIP, invalid map and incompatible project before any generation progress', () => {
  const runner = createJobRunner(); let progressed = false;
  for (const job of [
    { kind: 'material-png', document: createBrickProject(), map: 'unknown' },
    { kind: 'material-png', document: createBrickProject() },
    { kind: 'material-zip', document: createBrickProject({ output: { maps: [] } }) },
    { kind: 'material-zip', document: createDocument(DEFAULTS) },
    { kind: 'material-zip', document: null },
  ]) assert.throws(() => runner.run(job, () => { progressed = true; }));
  assert.equal(progressed, false);
});

test('File session prevents read races, edits during read and late restoration after disposal', async () => {
  let current = createBrickProject().settings, restored = 0;
  const states = [], session = new BrickFileSession({ getSettings: () => current, onRestore(value) { current = value; restored++; }, onState: state => states.push(state) });
  const old = deferred(), a = session.open({ size: 0, text: () => old.promise });
  await session.open(file(createBrickProject({ geometry: { seed: 73 } })));
  old.resolve(JSON.stringify(createBrickProject({ geometry: { seed: 99 } }))); await a;
  assert.equal(current.geometry.seed, 73); assert.equal(restored, 1);
  const edited = deferred(), b = session.open({ size: 0, text: () => edited.promise });
  current = createBrickProject({ geometry: { seed: 812 } }).settings;
  edited.resolve(JSON.stringify(createBrickProject())); await b;
  assert.equal(current.geometry.seed, 812); assert.equal(restored, 1);
  assert.match(session.state.notice, /변경/);
  assert.equal(session.state.reading, false);
  await session.open({ size: 1, text: async () => 'invalid' });
  assert.equal(restored, 1); assert.match(session.state.notice, /실패/);
  const late = deferred(), c = session.open({ size: 0, text: () => late.promise });
  session.dispose(); const count = states.length;
  late.resolve(JSON.stringify(createBrickProject())); await c;
  assert.equal(restored, 1); assert.equal(states.length, count);
});

test('File session keeps export/retry snapshots, surfaces download failure, cancels and ignores late results', async () => {
  let current = createBrickProject({ geometry: { seed: 73 }, output: { resolution: 256 } }).settings;
  const requests = [], downloads = [], states = []; let blocked = true;
  const client = { request(job, progress) { const work = deferred(); requests.push({ job, progress, ...work }); return work.promise; }, cancel() { requests.at(-1)?.reject(abortError()); }, dispose() { this.cancel(); } };
  const session = new BrickFileSession({ getSettings: () => current, onRestore() {}, onState: state => states.push(state), client,
    download(...args) { if (blocked) throw Error('download blocked'); downloads.push(args); }, save() { throw Error('save blocked'); } });
  session.save(); assert.match(session.state.notice, /저장 실패/);
  const first = session.export('material-png', 'normal');
  session.export('material-zip'); assert.equal(requests.length, 1);
  current = createBrickProject({ geometry: { seed: 99 }, output: { resolution: 512 } }).settings;
  requests[0].resolve({ bytes: new Uint8Array([1]), filename: 'test.png', type: 'image/png' }); await first;
  assert.match(session.state.notice, /출력 실패/); assert.equal(session.state.canRetry, true);
  blocked = false;
  const retry = session.retry();
  assert.equal(requests[1].job, requests[0].job);
  assert.equal(requests[1].job.document.settings.geometry.seed, 73);
  requests[1].resolve({ bytes: new Uint8Array([2]), filename: 'test.png', type: 'image/png' }); await retry;
  assert.equal(downloads.length, 1); assert.equal(session.state.canRetry, false);
  const cancel = session.export('material-zip'); session.cancel(); await cancel;
  assert.equal(session.state.exporting, false); assert.equal(session.state.canRetry, true);
  client.cancel = () => {}; // Simulate a transport that delivers a result even after cancellation.
  const stale = session.retry(), staleRequest = requests.at(-1);
  session.cancel();
  const last = session.export('material-png', 'height'), request = requests.at(-1);
  staleRequest.progress({ stage: 'stale progress', done: 99, total: 99 });
  staleRequest.resolve({ bytes: new Uint8Array([3]), filename: 'stale.zip', type: 'application/zip' }); await stale;
  assert.equal(downloads.length, 1); assert.equal(session.state.exporting, true);
  assert.equal(session.state.progress.stage, '출력 준비');
  session.dispose(); const count = states.length;
  request.resolve({ bytes: new Uint8Array([3]), filename: 'late.zip', type: 'application/zip' }); await last;
  assert.equal(downloads.length, 1); assert.equal(states.length, count);
});

test('Bundled export Worker produces PNG/ZIP, cancels high-resolution work and recovers without affecting preview', async () => {
  const { workerSource } = await buildArtifact();
  const client = new WorkerClient(() => {
    const thread = new NodeWorker(`const {parentPort}=require('node:worker_threads');globalThis.self={postMessage:(data,transfer)=>parentPort.postMessage(data,transfer)};${workerSource}\nparentPort.on('message',data=>self.onmessage({data}));`, { eval: true });
    const adapter = { postMessage: data => thread.postMessage(data), terminate: () => thread.terminate() };
    thread.on('message', data => adapter.onmessage?.({ data })); thread.on('error', error => adapter.onerror?.({ message: error.message }));
    return adapter;
  }, 20000);
  try {
    const document = createBrickProject({ output: { resolution: 256 } });
    const png = await client.request({ kind: 'material-png', document, map: 'roughness' });
    assert.deepEqual(decodePng(png.bytes).pixels, generateBrickMaterial({}, 256).maps.roughness);
    const zip = await client.request({ kind: 'material-zip', document });
    assert.equal(Object.keys(unzipSync(zip.bytes)).length, 7);
    const started = deferred();
    const heavy = client.request({ kind: 'material-zip', document: createBrickProject({ output: { resolution: 2048 }, mapSettings: { aoRadius: 12 } }) }, started.resolve);
    const rejected = assert.rejects(heavy, { name: 'AbortError' });
    await started.promise; client.cancel(); await rejected;
    assert.deepEqual((await client.request({ kind: 'material-png', document, map: 'roughness' })).bytes, png.bytes);
    const preview = await client.request({ kind: 'material-preview', size: 96, settings: {} });
    assert.equal(preview.maps.height.length, 96 * 96 * 4);
  } finally { client.dispose(); }
});

test('Material PNG output supports 256/512/1024/2048 dimensions, full RGBA and stable UV height values', () => {
  const runner = createJobRunner(), reference = generateBrickMaterial({}, 256, { aoIntensity: 0, normalStrength: 0 }).maps.height;
  for (const resolution of [256, 512, 1024, 2048]) {
    const result = runner.run({ kind: 'material-png', document: createBrickProject({ output: { resolution }, mapSettings: { aoIntensity: 0, normalStrength: 0 } }), map: 'height' });
    const decoded = decodePng(result.bytes); assert.equal(decoded.size, resolution);
    for (let index = 0; index < decoded.pixels.length; index += 4) {
      assert.equal(decoded.pixels[index], decoded.pixels[index + 1]); assert.equal(decoded.pixels[index], decoded.pixels[index + 2]); assert.equal(decoded.pixels[index + 3], 255);
    }
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) assert.equal(decoded.pixels[(y * resolution / 256 * resolution + x * resolution / 256) * 4], reference[(y * 256 + x) * 4]);
  }
});
