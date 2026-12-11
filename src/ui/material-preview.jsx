import React, { useEffect, useId, useRef, useState } from 'react';
import { MaterialRenderer } from '../preview/material-renderer.js';
import { MATERIAL_VIEW_DEFAULTS } from '../preview/material-scene.js';
import { bindPreviewRotation } from '../preview/rotation-input.js';
import { HistoryGesture } from './history.jsx';
import { Select, Slider } from './controls.jsx';

// Viewing a light/shape must not start a material-history gesture or a 96px job.
const VIEW_GESTURE = Object.freeze({ begin() {}, end() {} });

export function MaterialViewControls({ view, onChange }) {
  const field = key => value => onChange(current => ({ ...current, [key]: value }));
  return <HistoryGesture.Provider value={VIEW_GESTURE}>
    <section className="material-view-controls" aria-label="3D 미리보기 설정">
      <Select label="Preview Shape (미리보기 형태)" value={view.shape} onChange={field('shape')} options={[{ value: 'plane', label: 'Plane (평면)' }, { value: 'sphere', label: 'Sphere (구)' }]} />
      <Slider label="Light Azimuth (조명 좌우, °)" value={view.azimuth} onChange={field('azimuth')} min={-180} max={180} step={1} defaultValue={MATERIAL_VIEW_DEFAULTS.azimuth} />
      <Slider label="Light Elevation (조명 높이, °)" value={view.elevation} onChange={field('elevation')} min={-80} max={80} step={1} defaultValue={MATERIAL_VIEW_DEFAULTS.elevation} />
      <Slider label="Light Intensity (조명 밝기)" value={view.brightness} onChange={field('brightness')} min={0} max={5} step={0.1} defaultValue={MATERIAL_VIEW_DEFAULTS.brightness} />
      <Slider label="Texture Repeat (반복 횟수)" value={view.repeat} onChange={field('repeat')} min={1} max={8} step={1} integer defaultValue={MATERIAL_VIEW_DEFAULTS.repeat} />
      <p className="control-help">좌우 0°는 정면, 음수는 왼쪽, 양수는 오른쪽 조명입니다. 밝기가 높을수록 밝아지고 0은 소등입니다. 반복 2는 가로·세로 각각 두 번입니다.</p>
      <button type="button" onClick={() => onChange(MATERIAL_VIEW_DEFAULTS)}>3D 보기 초기화</button>
      <button type="button" onClick={() => onChange(current => ({ ...current, orientation: MATERIAL_VIEW_DEFAULTS.orientation }))}>회전 초기화</button>
    </section>
  </HistoryGesture.Provider>;
}

export function MaterialPreview({ result, view, active = true, onViewChange, materialLabel = '벽돌' }) {
  const canvasRef = useRef(null), requestDraw = useRef(() => {});
  const helpId = useId();
  const latest = useRef({ result, view });
  latest.current = { result, view };
  const [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    let renderer = null, frame = null, stopped = false;
    const draw = () => {
      frame = null;
      if (stopped || !renderer || renderer.disposed) return;
      try {
        const width = canvas.getBoundingClientRect().width * Math.min(window.devicePixelRatio || 1, 2);
        renderer.render(latest.current.result, latest.current.view, width);
        setError('');
      } catch (problem) { setError(problem.message); }
    };
    const schedule = () => { if (!stopped && frame === null) frame = window.requestAnimationFrame(draw); };
    const start = () => {
      try { renderer = new MaterialRenderer(canvas); schedule(); }
      catch (problem) { setError(problem.message); }
    };
    const lost = event => {
      event.preventDefault();
      renderer?.dispose();
      setError('3D 그래픽 연결이 끊겼습니다. 자동 복구를 기다리거나 2D 보기로 전환하세요.');
    };
    const restored = () => { renderer?.dispose(); start(); };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    requestDraw.current = schedule;
    start();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    observer?.observe(canvas);
    window.addEventListener('resize', schedule);
    return () => {
      stopped = true;
      if (frame !== null) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      renderer?.dispose(true);
      requestDraw.current = () => {};
    };
  }, [active, attempt]);
  useEffect(() => {
    if (active && onViewChange) return bindPreviewRotation(canvasRef.current, onViewChange);
  }, [active, attempt, onViewChange]);
  useEffect(() => { requestDraw.current(); }, [result, view]);
  return <>
    <canvas key={`${active}-${attempt}`} ref={canvasRef} className="material-3d-canvas" tabIndex={0} role="img" aria-describedby={helpId} aria-label={`${materialLabel} 재질 3D ${view.shape === 'plane' ? '평면' : '구'} 미리보기`} style={{ visibility: error ? 'hidden' : 'visible' }}>WebGL 기반 {materialLabel} 재질 미리보기</canvas>
    <p id={helpId} className="control-help">드래그로 자유 회전 · 방향키로 회전(Shift: 크게) · 더블클릭 또는 Home으로 회전 초기화. 평면은 뒷면도 표시합니다.</p>
    {error && <div className="job-status"><p role="alert">{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>3D 표시 재시도</button></div>}
  </>;
}
