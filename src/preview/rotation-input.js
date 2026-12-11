import { IDENTITY_ROTATION, composeRotation, axisRotation, trackballPoint, trackballRotation } from './quaternion.js';

// Single-pointer rotation; injected state makes pointer capture/cancellation testable.
export function bindPreviewRotation(canvas, onChange) {
  let drag = null;
  const rotate = delta => onChange(current => ({ ...current, orientation: composeRotation(delta, current.orientation) }));
  const finish = event => {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const id = drag.id;
    drag = null;
    canvas.classList.remove('is-rotating');
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  };
  const down = event => {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.classList.add('is-rotating');
    event.preventDefault();
  };
  const move = event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.buttons === 0) { finish(event); return; }
    const rect = canvas.getBoundingClientRect();
    const delta = trackballRotation(trackballPoint(drag.x, drag.y, rect), trackballPoint(event.clientX, event.clientY, rect));
    drag.x = event.clientX; drag.y = event.clientY;
    rotate(delta);
    event.preventDefault();
  };
  const reset = () => { finish(); onChange(current => ({ ...current, orientation: IDENTITY_ROTATION })); };
  const key = event => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = event.shiftKey ? 15 : 5;
    const changes = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (event.key === 'Home') reset();
    else if (changes[event.key]) {
      finish();
      const [dx, dy] = changes[event.key];
      rotate(axisRotation(dx ? [0, 1, 0] : [1, 0, 0], dx || dy));
    }
    else return;
    event.preventDefault();
  };
  const events = { pointerdown: down, pointermove: move, pointerup: finish, pointercancel: finish, lostpointercapture: finish, blur: () => finish(), webglcontextlost: () => finish(), dblclick: reset, keydown: key };
  for (const [name, handler] of Object.entries(events)) canvas.addEventListener(name, handler);
  return () => {
    for (const [name, handler] of Object.entries(events)) canvas.removeEventListener(name, handler);
    finish();
  };
}
