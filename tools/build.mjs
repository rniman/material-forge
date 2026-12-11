import { build } from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function buildArtifact() {
  const worker = await build({absWorkingDir:root,entryPoints:['src/worker/entry.js'],bundle:true,write:false,format:'iife',platform:'browser',target:'es2020',legalComments:'inline',metafile:true,charset:'utf8'});
  if(worker.warnings.length)throw new Error('Worker build warnings must be resolved.');
  const workerSource=worker.outputFiles[0].text;
  const result = await build({
    absWorkingDir: root,
    entryPoints: ['src/main.jsx'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"', '__MATERIAL_FORGE_WORKER__': JSON.stringify(workerSource) },
    minify: false,
    legalComments: 'inline',
    metafile: true,
    charset: 'utf8',
  });
  if (result.warnings.length) throw new Error('Build warnings must be resolved before distribution.');
  const packages = ['react', 'react-dom', 'scheduler', 'loose-envify', 'js-tokens', 'fflate'];
  const notices = [];
  for (const name of packages) {
    const folder = path.join(root, 'node_modules', name);
    const meta = JSON.parse(await fs.readFile(path.join(folder, 'package.json'), 'utf8'));
    const licenseName = (await fs.readdir(folder)).find(file => /^license(?:\.(?:txt|md))?$/i.test(file));
    if (!licenseName) throw new Error(`Missing license for ${name}`);
    notices.push(`${name} ${meta.version}\n${await fs.readFile(path.join(folder, licenseName), 'utf8')}`);
  }
  const licenses = '# Third-party notices\n\nRuntime dependencies included or used by the bundle:\n\n' + notices.join('\n\n');
  const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const css = await fs.readFile(path.join(root, 'src/styles.css'), 'utf8');
  const template = await fs.readFile(path.join(root, 'src/index.html'), 'utf8');
  const html = template
    .replace('/* MATERIAL_FORGE_CSS */', () => css)
    .replace('<!-- MATERIAL_FORGE_LICENSES -->', () => `<!--\n${licenses.replace(/--/g, '- -')}\n-->`)
    .replace('/* MATERIAL_FORGE_JS */', () => js);
  for (const output of [...Object.values(result.metafile.outputs),...Object.values(worker.metafile.outputs)]) {
    if (output.imports.some(item => item.external)) throw new Error('External runtime imports are not allowed.');
  }
  return { html, licenses, metafile: result.metafile, workerSource, workerMetafile:worker.metafile };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const artifact = await buildArtifact();
  await fs.writeFile(path.join(root, 'material_forge.html'), artifact.html);
  // Keep the previous entry point usable as a standalone file for the transition release.
  await fs.writeFile(path.join(root, 'noise_forge.html'), artifact.html);
  await fs.writeFile(path.join(root, 'THIRD_PARTY_NOTICES.md'), artifact.licenses);
  console.log(`Built material_forge.html and compatibility copy noise_forge.html (${Buffer.byteLength(artifact.html)} bytes each); runtime dependencies embedded.`);
}
