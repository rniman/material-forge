import { DEFAULTS } from '../settings/defaults.js';
import { SETTINGS_RULES } from '../settings/schema.js';
import { mapAdjustments } from '../settings/texture-output.js';
import { BLEND_MODE_OPTIONS } from '../data/options.js';
import { Slider, Select, Toggle, SectionHeader, RampPreview, ResetBtn } from './controls.jsx';
import { SourceControls, SourceVersion } from './source-controls.jsx';
import { resetParameters } from './map-actions.js';
import { seamlessAdvice } from '../data/guidance.js';

function SettingSlider({ settings, field, name, label, step }) {
  const { min, max, integer } = SETTINGS_RULES[name];
  return (
    <Slider
      label={label}
      value={settings[name]}
      defaultValue={DEFAULTS[name]}
      onChange={field(name)}
      min={min}
      max={max}
      integer={integer}
      step={step}
    />
  );
}

export function TextureControls({
  settings,
  field,
  change,
  reset,
  collapsed,
  toggleSection,
  tiledPreview,
  setTiledPreview,
}) {
  return (
    <>
      <SectionHeader>소스 (Source Type)</SectionHeader>
      <SourceControls settings={settings} field={field} />
      <SectionHeader collapsed={collapsed.params} onToggle={() => toggleSection('params')}>
        기본 설정 (Parameters)
      </SectionHeader>
      {!collapsed.params && (
        <>
          <details className="compatibility">
            <summary>호환성 설정</summary>
            <SourceVersion value={settings.generatorMode} onChange={field('generatorMode')} />
          </details>
          <Toggle label="반복 연결 (Seamless)" value={settings.seamless} onChange={field('seamless')} />
          {settings.seamless && (
            <Toggle label="반복 보기 (2×2)" value={tiledPreview} onChange={setTiledPreview} />
          )}
          <p className="control-help">{seamlessAdvice(settings)}</p>
          <ResetBtn
            label="기본 설정 초기화"
            onClick={() => {
              change(resetParameters(DEFAULTS));
              setTiledPreview(false);
            }}
          />
        </>
      )}
      <p className="control-help">고급 설정 (Advanced)</p>
      <SectionHeader collapsed={collapsed.blend} onToggle={() => toggleSection('blend')}>
        레이어 합성 (Layer Blend)
      </SectionHeader>
      {!collapsed.blend && (
        <>
          <Toggle label="레이어 합성 사용" value={settings.useBlend} onChange={field('useBlend')} />
          {settings.useBlend && (
            <>
              <SourceControls settings={settings} field={field} layer2 />
              <Select
                label="합성 방식"
                value={settings.blendMode}
                onChange={field('blendMode')}
                options={BLEND_MODE_OPTIONS}
              />
              <SettingSlider
                label="합성 비율"
                name="blendOpacity"
                settings={settings}
                field={field}
                step={0.05}
              />
              <ResetBtn
                label="합성 초기화"
                onClick={() => reset('blendMode', 'blendOpacity', 'blend2Type', 'blend2Scale', 'blend2Seed')}
              />
            </>
          )}
        </>
      )}
      <SectionHeader collapsed={collapsed.levels} onToggle={() => toggleSection('levels')}>
        밝기·대비 (Levels)
      </SectionHeader>
      {!collapsed.levels && (
        <>
          <SettingSlider label="밝기" name="brightness" settings={settings} field={field} step={0.01} />
          <SettingSlider label="대비" name="contrast" settings={settings} field={field} step={0.05} />
          <SettingSlider label="감마" name="gamma" settings={settings} field={field} step={0.05} />
          <ResetBtn label="밝기·대비 초기화" onClick={() => reset('brightness', 'contrast', 'gamma')} />
        </>
      )}
      <SectionHeader collapsed={collapsed.filters} onToggle={() => toggleSection('filters')}>
        필터 (Filters)
      </SectionHeader>
      {!collapsed.filters && (
        <>
          <Toggle label="필터 사용" value={settings.filterEnabled} onChange={field('filterEnabled')} />
          {settings.filterEnabled && (
            <>
              <SettingSlider label="흐림 반경" name="filterBlurAmt" settings={settings} field={field} />
              <SettingSlider
                label="선명도"
                name="filterSharpenAmt"
                settings={settings}
                field={field}
                step={0.1}
              />
              <SettingSlider
                label="명암 단계 수"
                name="filterPosterizeSteps"
                settings={settings}
                field={field}
              />
              <Toggle
                label="임계값 사용"
                value={settings.filterUseThreshold}
                onChange={field('filterUseThreshold')}
              />
              {settings.filterUseThreshold && (
                <SettingSlider
                  label="임계값"
                  name="filterThreshold"
                  settings={settings}
                  field={field}
                  step={0.01}
                />
              )}
              <ResetBtn
                label="필터 초기화"
                onClick={() =>
                  reset(
                    'filterBlurAmt',
                    'filterSharpenAmt',
                    'filterPosterizeSteps',
                    'filterUseThreshold',
                    'filterThreshold',
                  )
                }
              />
            </>
          )}
        </>
      )}
      <SectionHeader collapsed={collapsed.ramp} onToggle={() => toggleSection('ramp')}>
        Color Ramp
      </SectionHeader>
      {!collapsed.ramp && (
        <>
          <Toggle
            label="색상 변환 사용"
            value={settings.useColorRamp}
            onChange={(enabled) =>
              change(enabled ? { useColorRamp: true, outputType: 'height' } : { useColorRamp: false })
            }
          />
          {settings.useColorRamp && (
            <>
              <Select
                label="Preset"
                value={settings.colorRampPreset}
                onChange={field('colorRampPreset')}
                options={[
                  { value: 'terrain', label: 'Terrain' },
                  { value: 'lava', label: 'Lava' },
                  { value: 'ocean', label: 'Ocean' },
                  { value: 'heatmap', label: 'Heatmap' },
                  { value: 'moss', label: 'Moss' },
                  { value: 'grayscale', label: 'Grayscale' },
                ]}
              />
              <RampPreview preset={settings.colorRampPreset} />
              <ResetBtn label="색상 초기화" onClick={() => reset('colorRampPreset')} />
            </>
          )}
        </>
      )}
    </>
  );
}

export function TextureAdjustments({ settings, field, reset }) {
  const adjust = mapAdjustments(settings);
  return (
    <section className="map-adjustments" aria-label="표시 맵 세부 설정">
      {adjust.normal && (
        <>
          <SettingSlider
            label="Normal 강도"
            name="normalStrength"
            settings={settings}
            field={field}
            step={0.5}
          />
          <ResetBtn label="Normal 초기화" onClick={() => reset('normalStrength')} />
        </>
      )}
      {adjust.ao && (
        <>
          <SettingSlider label="AO 반경" name="aoRadius" settings={settings} field={field} />
          <SettingSlider label="AO 강도" name="aoIntensity" settings={settings} field={field} step={0.5} />
          <ResetBtn label="AO 초기화" onClick={() => reset('aoRadius', 'aoIntensity')} />
        </>
      )}
      {adjust.curvature && (
        <>
          <SettingSlider
            label={
              settings.useChannelPack
                ? '곡률·경계 강도'
                : settings.outputType === 'edge'
                  ? '경계 강도'
                  : '곡률 강도'
            }
            name="curvatureStrength"
            settings={settings}
            field={field}
          />
          <ResetBtn label="곡률·경계 초기화" onClick={() => reset('curvatureStrength')} />
        </>
      )}
    </section>
  );
}
