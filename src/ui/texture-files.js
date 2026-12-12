import { useEffect, useRef, useState } from 'react';
import { WorkerClient } from '../worker/client.js';
import { downloadBytes } from '../output/download.js';
import { applyDocument, convertLegacyPreset } from '../settings/schema.js';
import { readPresets, writePresets, presetSettings } from '../settings/preset-storage.js';
import { readSettingsFile, downloadSettings } from '../output/settings-file.js';

function loadPresets() {
  try {
    return { presets: readPresets(globalThis.localStorage), error: '' };
  } catch (error) {
    return {
      presets: {},
      error: `프리셋 읽기 실패: ${error.message} 원본은 유지됩니다. JSON 저장을 이용하세요.`,
    };
  }
}

// Keep presets and file reads alive when a settings section is collapsed.
export function useTextureFiles(settings, history, setViewChannel) {
  const [storageState] = useState(loadPresets);
  const [presets, setPresets] = useState(storageState.presets);
  const [notice, setNotice] = useState(storageState.error);
  const [reading, setReading] = useState(false);
  const fileRef = useRef(null);
  const importToken = useRef(0);
  const [presetName, setPresetName] = useState('');

  const applyBuiltinPreset = (recipe) => {
    history.end();
    history.change(recipe.settings);
    setViewChannel('rgba');
    setNotice(`${recipe.name} 적용. Undo로 이전 설정을 복원할 수 있습니다.`);
  };
  const applySavedPreset = (preset) => {
    try {
      history.change(convertLegacyPreset(preset).settings);
      setNotice('프리셋 적용: 포함된 설정만 변경했습니다.');
    } catch (error) {
      setNotice(`프리셋 적용 실패: ${error.message} 기존 작업을 유지합니다.`);
    }
  };
  const persist = (next) => {
    try {
      if (storageState.error) throw new Error('읽지 못한 저장소를 덮어쓸 수 없습니다. JSON으로 백업하세요.');
      writePresets(globalThis.localStorage, next);
      setPresets(next);
      setNotice('브라우저 프리셋 저장 완료.');
      return true;
    } catch (error) {
      setNotice(`프리셋 저장 실패: ${error.message} JSON 저장을 이용하세요.`);
      return false;
    }
  };
  const savePreset = (name) => {
    if (!name.trim()) {
      setNotice('프리셋 이름을 입력하세요.');
      return;
    }
    if (persist({ ...presets, [name.trim()]: settings })) setPresetName('');
  };
  const deletePreset = (name) => {
    const next = { ...presets };
    delete next[name];
    persist(next);
  };
  const saveJson = (
    kind,
    values = kind === 'preset' ? presetSettings(settings) : settings,
    legacy = false,
  ) => {
    try {
      downloadSettings(legacy ? convertLegacyPreset(values).settings : values, kind);
      setNotice('JSON 다운로드를 요청했습니다. 브라우저의 다운로드 목록을 확인하세요.');
    } catch (error) {
      setNotice(`JSON 저장 실패: ${error.message}`);
    }
  };
  const openJson = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const token = ++importToken.current;
    setReading(true);
    setNotice('JSON 파일 읽는 중…');
    try {
      const document = await readSettingsFile(file);
      if (token !== importToken.current) return;
      // Resolve against the latest state when reading ends, including intervening edits.
      history.end();
      history.change((current) => applyDocument(current, document), true);
      setNotice(
        document.kind === 'project'
          ? '프로젝트 전체를 복원했습니다. Undo로 되돌릴 수 있습니다.'
          : '프리셋에 포함된 설정만 적용했습니다. Undo로 되돌릴 수 있습니다.',
      );
    } catch (error) {
      if (token === importToken.current)
        setNotice(`JSON 열기 실패: ${error.message} 기존 작업을 유지합니다.`);
    } finally {
      if (token === importToken.current) setReading(false);
    }
  };

  return {
    notice,
    setNotice,
    reading,
    fileRef,
    openJson,
    saveJson,
    presets,
    presetName,
    setPresetName,
    applyBuiltinPreset,
    applySavedPreset,
    savePreset,
    deletePreset,
  };
}

// An export owns the settings from its start. Ignore late messages after cancellation.
export function useTextureExport(settings, setNotice) {
  const [exportStatus, setExportStatus] = useState(null);
  const exportClient = useRef(null);
  const exportSequence = useRef(0);
  useEffect(
    () => () => {
      exportSequence.current++;
      exportClient.current?.dispose();
    },
    [],
  );

  const runExport = async (kind, maps) => {
    if (exportClient.current?.pending) return;
    const current = ++exportSequence.current;
    if (!exportClient.current) exportClient.current = new WorkerClient();
    setExportStatus({ stage: '출력 준비', done: 0, total: maps.length * 2 + 1 });
    try {
      const result = await exportClient.current.request({ kind, maps, settings }, (status) => {
        if (current === exportSequence.current) setExportStatus(status);
      });
      if (current !== exportSequence.current) return;
      downloadBytes(result.bytes, result.filename, result.type);
      setNotice(`${result.filename} 다운로드를 요청했습니다. 시작 시점 설정으로 출력했습니다.`);
    } catch (error) {
      if (current === exportSequence.current) {
        setNotice(
          error.name === 'AbortError'
            ? '출력을 취소했습니다.'
            : `출력 실패: ${error.message} 설정을 유지했습니다. 재시도하거나 해상도를 낮추세요.`,
        );
      }
    } finally {
      if (current === exportSequence.current) {
        setExportStatus(null);
      }
    }
  };
  const cancelExport = () => {
    exportSequence.current++;
    exportClient.current?.cancel();
    setExportStatus(null);
    setNotice('출력을 취소했습니다. 다시 출력할 수 있습니다.');
  };

  return { exporting: exportStatus !== null, exportStatus, runExport, cancelExport };
}
