import { createDocument, parseDocument, MAX_DOCUMENT_BYTES } from '../settings/schema.js';
import { downloadBytes } from './download.js';

export async function readSettingsFile(file) {
  if (file.size > MAX_DOCUMENT_BYTES) throw new Error('설정 파일은 1MiB 이하여야 합니다.');
  return parseDocument(await file.text());
}

export function downloadSettings(settings, kind, environment = globalThis) {
  const text = JSON.stringify(createDocument(settings, kind), null, 2) + '\n';
  downloadBytes(text, `material-forge-${kind}.json`, 'application/json;charset=utf-8', environment);
}
