import { BUILTIN_PRESETS } from '../data/presets.js';
import { Swatch } from './workspace-tools.jsx';
import { FONT, C, inputStyle, smallBtnStyle } from './theme.js';

export function TexturePresets({ files }) {
  const {
    presets,
    presetName,
    setPresetName,
    applyBuiltinPreset,
    applySavedPreset,
    savePreset,
    deletePreset,
    saveJson,
  } = files;
  return (
    <>
      <p className="control-help">
        내장 프리셋은 소스부터 출력 맵까지 함께 적용합니다. Seed·생성기 모드·파일 이름·해상도는 유지합니다.
      </p>
      {BUILTIN_PRESETS.map(({ group, recipes }) => (
        <fieldset key={group} className="preset-group">
          <legend>{group}</legend>
          <div>
            {recipes.map((recipe) => (
              <button type="button" key={recipe.name} onClick={() => applyBuiltinPreset(recipe)}>
                <Swatch name={recipe.name} />
                {recipe.name}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      {Object.keys(presets).length > 0 && (
        <>
          <div style={{ fontSize: 12, color: C.textDim, marginBottom: 6 }}>저장한 프리셋</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
            {Object.keys(presets).map((name) => (
              <div key={name} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => applySavedPreset(presets[name])}
                  style={{
                    flex: 1,
                    padding: '4px 8px',
                    border: `1px solid ${C.accent}40`,
                    borderRadius: 3,
                    background: C.accent + '10',
                    color: C.accent,
                    fontSize: 12,
                    fontFamily: FONT,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {name}
                </button>
                <button
                  type="button"
                  onClick={() => saveJson('preset', presets[name], true)}
                  aria-label={`${name} JSON 저장`}
                >
                  JSON
                </button>
                <button
                  type="button"
                  aria-label={`${name} 삭제`}
                  onClick={() => deletePreset(name)}
                  style={{
                    padding: '4px 6px',
                    border: `1px solid ${C.inputBorder}`,
                    borderRadius: 3,
                    background: 'transparent',
                    color: C.textDim,
                    fontSize: 12,
                    fontFamily: FONT,
                    cursor: 'pointer',
                  }}
                >
                  삭제
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
        <input
          type="text"
          aria-label="프리셋 이름"
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          placeholder="프리셋 이름"
          style={{ ...inputStyle, flex: 1, fontSize: 12 }}
        />
        <button
          type="button"
          onClick={() => savePreset(presetName)}
          style={{ ...smallBtnStyle, fontSize: 12 }}
        >
          저장
        </button>
      </div>
      <button type="button" style={smallBtnStyle} onClick={() => saveJson('preset')}>
        프리셋 JSON 저장
      </button>
    </>
  );
}
