import { WorkerClient } from '../worker/client.js';
import { MATERIAL_OUTPUT_MAPS } from '../settings/material-packing.js';
import { createBrickProject } from '../settings/brick-project.js';
import { readBrickProjectFile, downloadBrickProject } from './brick-project-file.js';
import { downloadBytes } from './download.js';
import { stableKey } from '../core/cache.js';

export const BRICK_FILE_STATE = Object.freeze({ reading: false, exporting: false, progress: null, notice: '', canRetry: false, job: null, checkpointKey: null, checkpointSource: null });
const message = error => error?.message || String(error);

// Side effects are injected so read races, snapshot retries and download failures can be tested without a browser.
export class BrickFileSession {
  constructor({ getSettings, onRestore, onState, client = new WorkerClient(), download = downloadBytes, save = downloadBrickProject,
    createProject = createBrickProject, readProject = readBrickProjectFile, pngKind = 'material-png', zipKind = 'material-zip' }) {
    Object.assign(this, { getSettings, onRestore, onState, client, download, saveProject: save, createProject, readProject, pngKind, zipKind });
    this.state = BRICK_FILE_STATE;
    this.readToken = 0; this.sequence = 0; this.disposed = false; this.lastJob = null;
  }
  update(patch) {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch };
    this.onState(this.state);
  }
  save() {
    if (this.disposed) return;
    try {
      const document = this.createProject(this.getSettings()), checkpointKey = stableKey(document.settings);
      this.saveProject(document.settings);
      this.update({ checkpointKey, checkpointSource: 'save', notice: '재질 프로젝트 JSON 다운로드를 요청했습니다. 브라우저 다운로드 목록을 확인하세요.' });
    } catch (error) { this.update({ notice: `재질 저장 실패: ${message(error)} 현재 작업을 유지합니다.` }); }
  }
  async open(file) {
    if (this.disposed || !file) return;
    const token = ++this.readToken, original = this.getSettings();
    this.update({ reading: true, notice: '재질 프로젝트 읽는 중…' });
    try {
      const document = await this.readProject(file);
      if (this.disposed || token !== this.readToken) return;
      if (this.getSettings() !== original) throw new Error('읽는 동안 설정이 변경되어 복원을 중단했습니다. 필요하면 파일을 다시 여세요.');
      this.onRestore(document.settings);
      this.update({ checkpointKey: stableKey(document.settings), checkpointSource: 'open', notice: '재질 프로젝트 전체를 복원했습니다. Undo로 이전 설정을 복원할 수 있습니다.' });
    } catch (error) {
      if (token === this.readToken) this.update({ notice: `재질 열기 실패: ${message(error)} 현재 작업을 유지합니다.` });
    } finally { if (token === this.readToken) this.update({ reading: false }); }
  }
  export(kind, map) {
    if (this.disposed || this.state.exporting) return;
    try {
      if (![this.pngKind, this.zipKind].includes(kind) || (kind === this.pngKind && !MATERIAL_OUTPUT_MAPS.includes(map))) throw new Error('출력 맵 또는 작업이 잘못되었습니다.');
      const document = this.createProject(this.getSettings());
      if (kind === this.zipKind && !document.settings.output.maps.length) throw new Error('ZIP에 넣을 맵을 선택하세요.');
      return this.start(Object.freeze({ kind, document, ...(kind === this.pngKind ? { map } : {}) }));
    } catch (error) { this.update({ notice: `출력 준비 실패: ${message(error)} 현재 작업을 유지합니다.` }); }
  }
  async start(job) {
    if (this.disposed || this.state.exporting) return;
    const current = ++this.sequence;
    this.lastJob = job;
    this.update({ exporting: true, job, canRetry: false, progress: { stage: '출력 준비', done: 0, total: 1 }, notice: '' });
    try {
      const result = await this.client.request(job, status => { if (current === this.sequence) this.update({ progress: status }); });
      if (this.disposed || current !== this.sequence) return;
      this.download(result.bytes, result.filename, result.type);
      this.update({ notice: `${result.filename} 다운로드를 요청했습니다. 출력 시작 시점의 설정을 사용했습니다.`, canRetry: false });
    } catch (error) {
      if (current === this.sequence) this.update({ notice: `재질 출력 실패: ${message(error)} 현재 작업을 유지합니다. 이전 출력 재시도 또는 해상도를 낮춘 새 출력을 이용하세요.`, canRetry: true });
    } finally { if (current === this.sequence) this.update({ exporting: false, progress: null }); }
  }
  cancel() {
    if (!this.state.exporting || this.disposed) return;
    this.sequence++; this.client.cancel();
    this.update({ exporting: false, progress: null, canRetry: true, notice: '재질 출력을 취소했습니다. 이전 출력 재시도는 같은 시작 설정을 사용합니다.' });
  }
  retry() { if (this.lastJob && this.state.canRetry) return this.start(this.lastJob); }
  dispose() { this.disposed = true; this.readToken++; this.sequence++; this.client.dispose(); }
}
