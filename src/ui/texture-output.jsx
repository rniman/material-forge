import { useState } from 'react';
import { mapFilename } from '../output/names.js';
import { PACK_PRESETS } from '../data/options.js';
import { BASE_MAPS, OUTPUT_MAPS, PACK_CHANNELS, packingPatch } from '../settings/texture-output.js';
import { SETTINGS_RULES } from '../settings/schema.js';
import { C, FONT, inputStyle } from './theme.js';
import { SectionHeader, Toggle, Select, ResetBtn } from './controls.jsx';

const CHANNEL_COLORS = { R: '#ff6b6b', G: '#69db7c', B: '#74c0fc', A: '#868e96' };
const PACK_FIELDS = PACK_CHANNELS.flatMap((ch) => ['pack' + ch, 'packInv' + ch]);

export function TextureOutput({
  settings,
  change,
  field,
  reset,
  collapsed,
  toggleSection,
  displayedMap,
  exporting,
  runExport,
}) {
  const { resolution, channelMode, invert, textureName, useChannelPack } = settings;
  const [selectedMaps, setSelectedMaps] = useState(BASE_MAPS);
  const [exportHover, setExportHover] = useState(false);
  const [batchHover, setBatchHover] = useState(false);
  const toggleMap = (map, checked) =>
    setSelectedMaps((list) => (checked ? [...list, map] : list.filter((value) => value !== map)));
  const handleExport = () => runExport('png', [displayedMap]);
  const handleBatchExport = () => runExport('zip', selectedMaps);
  const handlePackExport = () => runExport('png', ['packed']);

  return (
    <>
      <SectionHeader collapsed={collapsed.xport} onToggle={() => toggleSection('xport')}>
        PNG·ZIP 출력 (Export)
      </SectionHeader>
      {!collapsed.xport && (
        <>
          <div style={{ marginBottom: 10 }}>
            <label
              htmlFor="texture-name"
              style={{
                display: 'block',
                fontSize: 12,
                color: C.textDim,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                marginBottom: 3,
              }}
            >
              파일 이름
            </label>
            <input
              id="texture-name"
              type="text"
              maxLength={SETTINGS_RULES.textureName.maxLength}
              value={textureName}
              onChange={(e) => change({ textureName: e.target.value })}
              placeholder="파일 이름 접두사 (선택)"
              style={{ ...inputStyle, fontSize: 12 }}
            />
            <div style={{ fontSize: 12, color: C.textDim, marginTop: 3 }}>
              {mapFilename(settings, displayedMap, Number(resolution))}
            </div>
          </div>
          <Select
            label="출력 해상도"
            value={resolution}
            onChange={field('resolution')}
            options={SETTINGS_RULES.resolution.values.map((value) => ({ value, label: value }))}
          />
          {displayedMap === 'height' && (
            <Select
              label="채널 구성"
              value={channelMode}
              onChange={field('channelMode')}
              options={[
                { value: 'grayscale', label: 'Grayscale' },
                { value: 'rgba', label: 'RGBA (4ch)' },
              ]}
            />
          )}
          {!useChannelPack && <Toggle label="반전" value={invert} onChange={field('invert')} />}
          <ResetBtn
            label="출력 설정 초기화"
            onClick={() => reset('resolution', 'channelMode', 'invert', 'textureName')}
          />
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            onMouseEnter={() => setExportHover(true)}
            onMouseLeave={() => setExportHover(false)}
            style={{
              width: '100%',
              padding: '11px 0',
              marginTop: 6,
              background: exporting ? C.accentDim : exportHover ? C.exportHover : C.export,
              border: 'none',
              borderRadius: 6,
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              fontFamily: FONT,
              cursor: exporting ? 'wait' : 'pointer',
              letterSpacing: '0.04em',
              transition: 'background 0.2s',
            }}
          >
            {exporting ? '생성 중…' : `현재 맵 PNG · ${displayedMap} (${resolution}×${resolution})`}
          </button>
          <fieldset className="zip-options">
            <legend>ZIP에 포함할 맵</legend>
            {OUTPUT_MAPS.map((map) => (
              <label key={map}>
                <input
                  type="checkbox"
                  aria-label={`ZIP ${map}`}
                  checked={selectedMaps.includes(map)}
                  onChange={(event) => toggleMap(map, event.target.checked)}
                />
                {map}
              </label>
            ))}
            <p className="export-summary">
              PNG {selectedMaps.length}개 · {resolution}px
            </p>
            <p className="control-help">
              project.json과 채널 설명(manifest.json)을 함께 저장합니다. Color Ramp는 선택한 Ramp를, Packed는
              채널 할당을 사용합니다.
            </p>
          </fieldset>
          <button
            type="button"
            onClick={handleBatchExport}
            disabled={exporting || !selectedMaps.length}
            onMouseEnter={() => setBatchHover(true)}
            onMouseLeave={() => setBatchHover(false)}
            style={{
              width: '100%',
              padding: '9px 0',
              marginTop: 6,
              background: exporting ? C.accentDim : batchHover ? '#5a9bd5' : '#3578a8',
              border: 'none',
              borderRadius: 6,
              color: '#fff',
              fontSize: 12,
              fontWeight: 600,
              fontFamily: FONT,
              cursor: exporting ? 'wait' : 'pointer',
              letterSpacing: '0.04em',
              transition: 'background 0.2s',
            }}
          >
            {exporting ? '생성 중…' : `선택 맵 ZIP 저장 (${selectedMaps.length})`}
          </button>
        </>
      )}
      <SectionHeader collapsed={collapsed.pack} onToggle={() => toggleSection('pack')}>
        채널 패킹 (Channel Pack)
      </SectionHeader>
      {!collapsed.pack && (
        <>
          <Toggle label="채널 패킹 사용" value={useChannelPack} onChange={field('useChannelPack')} />
          {useChannelPack && (
            <>
              <div style={{ fontSize: 12, color: C.textDim, marginBottom: 8 }}>
                RGBA 채널에 저장할 맵을 지정합니다. 미리보기에서 패킹 결과를 확인하세요.
              </div>
              <div style={{ fontSize: 12, color: C.textDim, marginBottom: 4 }}>채널 구성 프리셋</div>
              <p className="control-help">
                UE5 ORM: AO / Height / 0 / 1. Unity Mask: 0 / AO / 0 / 반전 Height. Height는
                Roughness·Smoothness가 아닙니다. v4·v5는 상수 0·1과 반전을 지원하며, 호환 v3에는 기존 상수
                제한이 남습니다.
              </p>
              <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
                {PACK_PRESETS.map(([name, cfg]) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() => change(packingPatch(cfg))}
                    style={{
                      padding: '4px 8px',
                      border: `1px solid ${C.inputBorder}`,
                      borderRadius: 3,
                      background: 'transparent',
                      color: C.text,
                      fontSize: 12,
                      fontFamily: FONT,
                      cursor: 'pointer',
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {PACK_CHANNELS.map((channel) => (
                <PackingChannel key={channel} channel={channel} settings={settings} change={change} />
              ))}
              <div
                style={{
                  fontSize: 12,
                  color: C.textDim,
                  marginTop: 4,
                  marginBottom: 8,
                  padding: '4px 6px',
                  background: C.input,
                  borderRadius: 3,
                  border: `1px solid ${C.panelBorder}`,
                }}
              >
                {PACK_CHANNELS.map(
                  (ch) => ch + '=' + settings['pack' + ch] + (settings['packInv' + ch] ? '(inv)' : ''),
                ).join(' ')}
              </div>
              <button
                type="button"
                onClick={handlePackExport}
                disabled={exporting}
                style={{
                  width: '100%',
                  padding: '9px 0',
                  marginTop: 2,
                  background: exporting ? C.accentDim : '#7c4dbd',
                  border: 'none',
                  borderRadius: 6,
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 600,
                  fontFamily: FONT,
                  cursor: exporting ? 'wait' : 'pointer',
                  letterSpacing: '0.04em',
                  transition: 'background 0.2s',
                }}
              >
                {exporting ? '생성 중…' : `Packed PNG 저장 (${resolution}x${resolution})`}
              </button>
              <ResetBtn label="패킹 초기화" onClick={() => reset(...PACK_FIELDS)} />
            </>
          )}
        </>
      )}
    </>
  );
}

function PackingChannel({ channel, settings, change }) {
  const color = CHANNEL_COLORS[channel];
  const source = settings['pack' + channel];
  const inverted = settings['packInv' + channel];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 5 }}>
      <span
        style={{
          fontSize: 12,
          fontWeight: 700,
          color,
          fontFamily: FONT,
          width: 14,
          flexShrink: 0,
        }}
      >
        {channel}
      </span>
      <select
        aria-label={`${channel} channel source`}
        value={source}
        onChange={(e) => change({ ['pack' + channel]: e.target.value })}
        style={{ ...inputStyle, flex: 1, fontSize: 12, padding: '5px 6px', cursor: 'pointer' }}
      >
        <optgroup label="Maps">
          <option value="height">Height</option>
          <option value="ao">AO</option>
          <option value="curvature">Curvature</option>
          <option value="edge">Edge</option>
        </optgroup>
        <optgroup label="Normal">
          <option value="normalR">Normal.X</option>
          <option value="normalG">Normal.Y</option>
          <option value="normalB">Normal.Z</option>
        </optgroup>
        <optgroup label="Constant">
          <option value="const0">Black (0)</option>
          <option value="const1">White (1)</option>
        </optgroup>
      </select>
      <button
        type="button"
        aria-label={`Invert ${channel} channel`}
        aria-pressed={inverted}
        onClick={() => change({ ['packInv' + channel]: !inverted })}
        title="Invert"
        style={{
          width: 20,
          height: 20,
          borderRadius: 3,
          border: `1px solid ${inverted ? color : C.inputBorder}`,
          background: inverted ? color + '30' : 'transparent',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            fontSize: 12,
            color: inverted ? color : C.textDim,
            fontFamily: FONT,
            fontWeight: 700,
          }}
        >
          I
        </span>
      </button>
    </div>
  );
}
