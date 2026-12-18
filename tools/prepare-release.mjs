import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { unzipSync, zipSync } from 'fflate';
import { parseBrickProject } from '../src/settings/brick-project.js';
import { parseCustomProject } from '../src/settings/custom-project.js';
import { parseSurfaceProject, SURFACE_TYPES } from '../src/settings/surface-material.js';
import { root } from './build.mjs';

const read = file => readFile(path.join(root, file));
const readText = async file => (await read(file)).toString('utf8').replaceAll('\r\n', '\n');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

const { name, version } = JSON.parse(await readText('package.json'));
const lock = JSON.parse(await readText('package-lock.json'));
assert.match(version, /^\d+\.\d+\.\d+$/);
assert.equal(lock.version, version);
assert.equal(lock.packages[''].version, version);
const tag = `v${version}`;
const archive = `${name}-${tag}.zip`;
const notes = await readText(`docs/releases/${tag}.md`);
const changelog = await readText('CHANGELOG.md');
assert.ok(notes.startsWith(`# Material Forge ${tag}\n`) && notes.includes(archive), 'Check release notes');
assert.ok(changelog.split('\n').includes(`## ${version}`), 'Missing changelog entry');

const primary = 'material_forge.html';
const legacy = 'noise_forge.html';
const downloads = { [primary]: await read(primary), [legacy]: await read(legacy) };
assert.ok(downloads[primary].equals(downloads[legacy]), 'HTML files differ');
const report = JSON.parse(await readText(process.argv[2]));
assert.equal(sha256(downloads[primary]), report.htmlSha256, 'Run browser validation on the new build first');
const notices = await read('THIRD_PARTY_NOTICES.md');
assert.ok(notices.length && downloads[primary].includes(notices.toString().replaceAll('--', '- -')), 'Notices differ');

const files = {
  ...downloads,
  'README.md': Buffer.from(notes),
  'CHANGELOG.md': Buffer.from(changelog),
  LICENSE: Buffer.from(await readText('LICENSE')),
  'THIRD_PARTY_NOTICES.md': notices,
};
for (const material of ['brick', ...SURFACE_TYPES, 'custom']) {
  const file = `examples/${material}.json`;
  const json = await readText(`docs/${file}`);
  if (material === 'brick') parseBrickProject(json);
  else if (material === 'custom') parseCustomProject(json);
  else parseSurfaceProject(material, json);
  files[file] = Buffer.from(json);
}

// Use a fixed local ZIP timestamp so the same inputs give the same download hash.
downloads[archive] = zipSync(files, { level: 9, mtime: new Date(2000, 0, 1) });
const restored = unzipSync(downloads[archive]);
assert.deepEqual(Object.keys(restored).sort(), Object.keys(files).sort());
for (const [file, bytes] of Object.entries(files)) {
  assert.ok(bytes.equals(restored[file]), `Invalid ZIP entry: ${file}`);
}

const output = path.join(root, 'dist', tag);
await mkdir(output, { recursive: true });
const sums = [];
for (const [file, bytes] of Object.entries(downloads)) {
  await writeFile(path.join(output, file), bytes);
  sums.push(`${sha256(bytes)}  ${file}`);
}
await writeFile(path.join(output, 'SHA256SUMS.txt'), sums.join('\n') + '\n');
console.log(`Prepared ${output} (browser validation ${report.date})\n${sums.join('\n')}`);
