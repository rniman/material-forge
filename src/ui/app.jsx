import { useState, useEffect, useRef } from 'react';
import { PreviewStage, useViewport, ZoomTools } from './preview-stage.jsx';
import { ProjectActions, WorkspaceSlot } from './workspace-tools.jsx';
import { DEFAULTS } from '../settings/defaults.js';
import { OUTPUT_MAPS } from '../settings/texture-output.js';
import { inspectChannel } from '../core/channels.js';
import { useWorkerPreview, previewStatus, FINAL_PREVIEW_SIZE } from './worker-preview.js';
import { FONT, C, OUTPUT_COLORS } from './theme.js';
import { Toggle, SectionHeader, OutputButton, Tag } from './controls.jsx';
import { HELP_TEXT, WORKSPACE_HELP } from '../data/help.js';
import { Guide } from './guide.jsx';
import { currentMap, selectMap } from './map-actions.js';
import { HistoryGesture, useSettingsHistory } from './history.jsx';
import { useWorkspaceShortcuts } from './workspace-shortcuts.js';
import { useTextureFiles, useTextureExport } from './texture-files.js';
import { TextureControls, TextureAdjustments } from './texture-controls.jsx';
import { TexturePresets } from './texture-presets.jsx';
import { TextureOutput } from './texture-output.jsx';

const MAP_LABELS = {
  height: 'Height',
  normal: 'Normal',
  ao: 'AO',
  curvature: 'Curvature',
  edge: 'Edge',
  colorRamp: 'Color Ramp',
  packed: 'Packed',
};

export function NoiseForgeFinal({ initialSections = {}, active = true, onPaneChange } = {}) {
  const history = useSettingsHistory(DEFAULTS);
  const { change } = history;
  const settings = history.state.present;
  const {
    noiseType,
    seamless,
    outputType,
    useColorRamp,
    useChannelPack,
    useBlend,
    packR,
    packG,
    packB,
    packA,
    resolution,
  } = settings;
  const field = (key) => (value) =>
    change((current) => ({ [key]: typeof value === 'function' ? value(current[key]) : value }));
  const reset = (...keys) => change(Object.fromEntries(keys.map((key) => [key, DEFAULTS[key]])));
  const preview = useWorkerPreview(settings, history.interacting, active);
  useEffect(() => {
    if (!active) history.end();
  }, [active, history.end]);
  const genTime = preview.result?.ms || 0;
  const previewSize = preview.result?.size || FINAL_PREVIEW_SIZE;
  const [viewChannel, setViewChannel] = useState('rgba');

  const [tiledPreview, setTiledPreview] = useState(false);
  const viewport = useViewport(active, previewSize * (tiledPreview && seamless ? 2 : 1));

  useWorkspaceShortcuts(active, history, viewport.zoom);
  const files = useTextureFiles(settings, history, setViewChannel);
  const { reading, fileRef, openJson, saveJson, notice, setNotice } = files;
  const { exporting, exportStatus, runExport, cancelExport } = useTextureExport(settings, setNotice);
  const [panelWidth, setPanelWidth] = useState(348);
  const dragging = useRef(false);

  const [collapsed, setCollapsed] = useState({
    blend: true,
    levels: true,
    filters: true,
    ramp: true,
    pack: true,
    presets: true,
    ...initialSections,
  });
  const canvasRef = useRef(null);
  const tileRef = useRef(null);

  const toggleSection = (key) => setCollapsed((p) => ({ ...p, [key]: !p[key] }));

  useEffect(() => {
    const onMove = (e) => {
      if (!dragging.current) return;
      setPanelWidth(Math.max(290, Math.min(600, e.clientX)));
    };
    const onUp = () => {
      dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, []);

  const actualOutput = useColorRamp && outputType === 'height' ? 'colorRamp' : outputType;
  const displayedMap = currentMap(settings);

  useEffect(() => {
    const canvas = canvasRef.current,
      result = preview.result;
    if (!canvas || !result) return;
    const size = result.size;
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) {
      setNotice('미리보기 Canvas 2D를 사용할 수 없습니다.');
      return;
    }
    context.putImageData(new ImageData(inspectChannel(result.pixels, viewChannel), size, size), 0, 0);
    if (tileRef.current) tileRef.current.style.backgroundImage = `url(${canvas.toDataURL()})`;
  }, [preview.result, viewChannel, tiledPreview, seamless]);

  const openExportSettings = () => {
    setCollapsed((current) => ({ ...current, xport: false }));
    onPaneChange?.('settings');
    requestAnimationFrame(() => document.getElementById('texture-name')?.focus());
  };

  const tagColor = useChannelPack ? OUTPUT_COLORS.packed : OUTPUT_COLORS[actualOutput] || C.accent;

  return (
    <HistoryGesture.Provider value={{ begin: history.begin, end: history.end }}>
      <main
        className="workspace texture-workspace"
        style={{
          display: 'flex',
          height: '100vh',
          width: '100vw',
          background: C.bg,
          fontFamily: FONT,
          color: C.text,
          overflow: 'hidden',
        }}
      >
        <div
          className="settings-panel"
          style={{
            width: panelWidth,
            minWidth: 290,
            maxWidth: 600,
            height: '100%',
            background: C.panel,
            borderRight: 'none',
            overflowY: 'auto',
            padding: '12px 14px',
            boxSizing: 'border-box',
          }}
        >
          <header className="material-brand">
            <h2 className="workspace-role-title">{WORKSPACE_HELP.texture.name}</h2>
            <span className="material-badge">
              {settings.generatorMode === 'v5'
                ? 'v5'
                : settings.generatorMode === 'stable'
                  ? '안정화 v4'
                  : '호환 v3'}
            </span>
          </header>
          <ProjectActions
            active={active}
            history={history}
            reading={reading}
            onOpen={() => fileRef.current.click()}
            onSave={() => saveJson('project')}
            onExport={openExportSettings}
          />
          <input
            ref={fileRef}
            type="file"
            aria-label="프로젝트 또는 프리셋 JSON"
            accept=".json,application/json"
            hidden
            onChange={openJson}
          />
          <SectionHeader collapsed={collapsed.presets} onToggle={() => toggleSection('presets')}>
            프리셋 (Presets)
          </SectionHeader>

          {!collapsed.presets && <TexturePresets files={files} />}
          <TextureControls
            settings={settings}
            change={change}
            field={field}
            reset={reset}
            collapsed={collapsed}
            toggleSection={toggleSection}
            tiledPreview={tiledPreview}
            setTiledPreview={setTiledPreview}
          />
          <TextureOutput
            settings={settings}
            change={change}
            field={field}
            reset={reset}
            collapsed={collapsed}
            toggleSection={toggleSection}
            displayedMap={displayedMap}
            exporting={exporting}
            runExport={runExport}
          />
          <div style={{ fontSize: 12, color: C.textDim, marginTop: 8, textAlign: 'center' }}>
            계산: {previewSize}×{previewSize} | {genTime.toFixed(0)}ms
            {parseInt(resolution) >= 2048 && (
              <span style={{ color: '#d29922' }}> | 고해상도 출력은 시간이 걸릴 수 있습니다</span>
            )}
          </div>
          <button type="button" className="reset-project" onClick={() => history.change(DEFAULTS, true)}>
            전체 초기화
          </button>
          <Guide
            onApply={(values) => {
              history.end();
              history.change(values, true);
              setNotice('예제 전체 설정을 적용했습니다. Undo로 복원할 수 있습니다.');
            }}
            onSave={(values) => saveJson('project', values)}
          />
          <div style={{ height: 20 }} />
        </div>

        <div
          className="panel-resizer"
          role="separator"
          aria-label="설정 패널 너비"
          aria-orientation="vertical"
          aria-valuemin={290}
          aria-valuemax={600}
          aria-valuenow={panelWidth}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              setPanelWidth((w) => Math.max(290, Math.min(600, w + (e.key === 'ArrowRight' ? 10 : -10))));
            }
          }}
          onMouseDown={(e) => {
            dragging.current = true;
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
            e.preventDefault();
          }}
          style={{
            width: 5,
            cursor: 'col-resize',
            background: C.panelBorder,
            flexShrink: 0,
            transition: 'background 0.15s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = C.accent)}
          onMouseLeave={(e) => {
            if (!dragging.current) e.currentTarget.style.background = C.panelBorder;
          }}
        />

        <div
          className="preview-panel"
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'flex-start',
            flexDirection: 'column',
            gap: 12,
            padding: 16,
            minWidth: 0,
            background: '#191e27',
            position: 'relative',
            overflow: 'auto',
          }}
        >
          <header className="material-preview-header">
            <div>
              <p className="material-eyebrow">
                {noiseType} · Seed {settings.seed}
              </p>
              <h2>2D 텍스처·마스크 확인</h2>
            </div>
          </header>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <div className="preview-actions texture-map-toolbar" role="group" aria-label="출력 맵 선택">
              {OUTPUT_MAPS.map((map) => (
                <OutputButton
                  key={map}
                  val={map}
                  label={MAP_LABELS[map]}
                  active={displayedMap === map}
                  onClick={() => change(selectMap(map))}
                />
              ))}
            </div>
            <WorkspaceSlot name="status" active={active}>
              <section
                aria-label="생성 작업"
                className="job-status"
                data-state={previewStatus(preview.state)}
              >
                <span>{genTime.toFixed(0)}ms</span>
                <p role="status">
                  {preview.state.label}
                  {!preview.current && preview.result ? ' · 이전 결과 표시 중' : ''}
                </p>
                {preview.state.error && <p role="alert">{preview.state.error}</p>}
                {preview.state.busy && (
                  <button type="button" onClick={preview.cancel}>
                    미리보기 취소
                  </button>
                )}
                {!preview.state.busy && (preview.state.error || preview.state.cancelled) && (
                  <button type="button" onClick={preview.retry}>
                    미리보기 재시도
                  </button>
                )}
                {exporting && (
                  <div>
                    <p role="status">
                      {exportStatus?.stage} · 완료 단계 {exportStatus?.done}/{exportStatus?.total}
                    </p>
                    <progress
                      aria-label="출력 완료 단계"
                      value={exportStatus?.done || 0}
                      max={exportStatus?.total || 1}
                    />
                    <button type="button" onClick={cancelExport}>
                      출력 취소
                    </button>
                    <p className="control-help">
                      출력 시작 시점의 설정을 사용합니다. 계산 중에도 설정을 조절할 수 있습니다.
                    </p>
                  </div>
                )}
              </section>
              {notice && (
                <p role="status" className="operation-status">
                  {notice}
                </p>
              )}
            </WorkspaceSlot>
            <Tag color={tagColor}>{useChannelPack ? 'PACKED' : actualOutput.toUpperCase()}</Tag>
            {seamless && <Tag color="#56d364">SEAMLESS</Tag>}
            {tiledPreview && seamless && <Tag color="#56d364">2x2</Tag>}
            {useBlend && <Tag color="#d2a8ff">BLEND</Tag>}
            {useColorRamp && actualOutput === 'colorRamp' && <Tag color="#f0883e">COLOR RAMP</Tag>}
            {useChannelPack && (
              <Tag color="#7c4dbd">
                R:{packR.substring(0, 3)} G:{packG.substring(0, 3)} B:{packB.substring(0, 3)} A:
                {packA.substring(0, 3)}
              </Tag>
            )}
          </div>
          <PreviewStage viewport={viewport}>
            <canvas
              className="preview-image"
              aria-label={HELP_TEXT.preview}
              ref={canvasRef}
              style={{
                width: '100%',
                height: 'auto',
                aspectRatio: '1 / 1',
                imageRendering: 'pixelated',
                borderRadius: 2,
                boxShadow: `0 0 60px ${tagColor}12`,
                display: tiledPreview && seamless ? 'none' : 'block',
              }}
            >
              {HELP_TEXT.preview}
            </canvas>
            {tiledPreview && seamless && (
              <div
                className="preview-image"
                ref={tileRef}
                style={{
                  width: '100%',
                  height: 'auto',
                  aspectRatio: '1 / 1',
                  borderRadius: 2,
                  backgroundSize: '50% 50%',
                  backgroundRepeat: 'repeat',
                  imageRendering: 'pixelated',
                  boxShadow: `0 0 60px ${tagColor}12`,
                }}
              />
            )}
          </PreviewStage>
          <div className="texture-output-tools">
            <ZoomTools viewport={viewport} />
            {seamless && <Toggle label="2×2 반복 보기" value={tiledPreview} onChange={setTiledPreview} />}
            <label>
              채널 보기{' '}
              <select
                aria-label="미리보기 채널"
                value={viewChannel}
                onChange={(event) => setViewChannel(event.target.value)}
              >
                {['rgba', 'r', 'g', 'b', 'a'].map((channel) => (
                  <option key={channel} value={channel}>
                    {channel.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={openExportSettings}>
              출력 설정
            </button>
            <button
              type="button"
              className="primary-export"
              disabled={exporting}
              onClick={() => runExport('png', [displayedMap])}
            >
              현재 맵 PNG · {displayedMap} ({resolution}px)
            </button>
          </div>
          <p className="control-help">
            표시 {viewport.size}px · 계산 {previewSize}×{previewSize} · 출력 {resolution}×{resolution} ·{' '}
            {useChannelPack ? 'Packed 출력' : '일반 맵 출력'}
          </p>

          <TextureAdjustments settings={settings} field={field} reset={reset} />
        </div>
      </main>
    </HistoryGesture.Provider>
  );
}
