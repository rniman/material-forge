import React, { useCallback, useEffect, useRef, useState } from 'react';

const limit = (n, min, max) => Math.max(min, Math.min(n, max));
const centred = { x: 0, y: 0, size: 'fit' };

export function layoutViewport(view, width, height, nativeSize) {
  const fit = Math.max(1, Math.min(width, height));
  const size = view.size === 'fit' ? fit : view.size === 'native' ? nativeSize : view.size;
  const clip = (offset, space) => {
    const extra = Math.max(0, (size - space) / 2);
    return extra > 0 ? limit(offset, -extra, extra) : 0;
  };
  return { size, x: clip(view.x, width), y: clip(view.y, height) };
}

export function zoomAt(view, width, height, nativeSize, direction, px = 0, py = 0) {
  const current = layoutViewport(view, width, height, nativeSize);
  const size = limit(Math.round(current.size * (direction > 0 ? 1.25 : 0.8)), 64, 4096);
  const ratio = size / current.size;
  return layoutViewport({
    size, x: px + (current.x - px) * ratio, y: py + (current.y - py) * ratio,
  }, width, height, nativeSize);
}

export function useViewport(active, nativeSize) {
  const stage = useRef(null);
  const [view, setView] = useState(centred);
  const [area, setArea] = useState({ width: 400, height: 400 });
  const { width, height } = area;
  const layout = layoutViewport(view, width, height, nativeSize);
  const zoom = useCallback(direction => {
    setView(old => zoomAt(old, width, height, nativeSize, direction));
  }, [width, height, nativeSize]);

  useEffect(() => {
    const node = stage.current;
    if (!active || !node) return;
    const measure = () => {
      if (node.clientWidth && node.clientHeight) setArea({ width: node.clientWidth, height: node.clientHeight });
    };
    const wheel = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || !event.deltaY || !node.clientWidth) return;
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      setView(old => zoomAt(old, node.clientWidth, node.clientHeight, nativeSize, -event.deltaY,
        event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2));
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(node);
    window.addEventListener('resize', measure);
    node.addEventListener('wheel', wheel, { passive: false });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      node.removeEventListener('wheel', wheel);
    };
  }, [active, nativeSize]);

  return { stage, ...layout, width, height, nativeSize, zoom, setView, mode: view.size };
}

export function ZoomTools({ viewport, prefix = '' }) {
  const { zoom, setView, size, nativeSize, mode } = viewport;
  return <div className="zoom-tools" role="group" aria-label={prefix + '미리보기 크기'}>
    <button type="button" aria-pressed={mode === 'fit'} onClick={() => setView(centred)}>화면 맞춤</button>
    <button type="button" aria-pressed={mode === 'native'} title="계산한 이미지의 실제 크기" onClick={() => setView({ ...centred, size: 'native' })}>1:1</button>
    <button type="button" aria-label={prefix + '미리보기 축소'} disabled={size <= 64} onClick={() => zoom(-1)}>−</button>
    <span title={'표시 ' + size + 'px'}>{Math.round(100 * size / nativeSize)}%</span>
    <button type="button" aria-label={prefix + '미리보기 확대'} disabled={size >= 4096} onClick={() => zoom(1)}>+</button>
  </div>;
}

export function PreviewStage({ viewport, children, reference, seeds }) {
  const { stage, x, y, size, width, height, nativeSize, setView } = viewport;
  const drag = useRef(null);
  const [split, setSplit] = useState(50);
  const canMove = size > width || size > height;
  const move = (x, y) => setView(layoutViewport({ size, x, y }, width, height, nativeSize));
  const onKeyDown = event => {
    if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? 80 : 24;
    if (event.key === 'Home') setView(centred);
    else if (event.key === 'ArrowRight') move(x - step, y);
    else if (event.key === 'ArrowLeft') move(x + step, y);
    else if (event.key === 'ArrowUp') move(x, y + step);
    else if (event.key === 'ArrowDown') move(x, y - step);
    else return;
    event.preventDefault();
  };
  const transform = { width: size, height: size, marginLeft: x - size / 2, marginTop: y - size / 2 };
  return <div className="material-stage zoom-stage" ref={stage} tabIndex={0} role="group"
    aria-label="2D 미리보기 · 휠로 확대, 드래그 또는 방향키로 이동, Home으로 화면 맞춤"
    data-pan={canMove} onKeyDown={onKeyDown}
    onPointerDown={event => {
      if (!canMove || event.button !== 0 || !event.isPrimary || event.target.closest('input')) return;
      drag.current = { id: event.pointerId, x: event.clientX - x, y: event.clientY - y };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      if (drag.current?.id === event.pointerId) move(event.clientX - drag.current.x, event.clientY - drag.current.y);
    }}
    onLostPointerCapture={event => { if (drag.current?.id === event.pointerId) drag.current = null; }}>
    <div className="image-plane" style={transform}>{children}</div>
    {reference && <>
      <div className="split-mask" style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}>
        <div className="image-plane" style={transform}>{reference}</div>
      </div>
      <span className="split-label">A · {seeds[0]}</span>
      <span className="split-label right">B · {seeds[1]}</span>
      <div className="split-line" style={{ left: split + '%' }} />
      <input type="range" className="split-slider" min="0" max="100" value={split}
        aria-label="기준 A와 현재 B의 분할 위치" aria-valuetext={'기준 A ' + split + '%'}
        onChange={event => setSplit(Number(event.target.value))} />
    </>}
  </div>;
}
