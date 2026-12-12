import { useEffect } from 'react';

// Text editing, native input shortcuts and browser zoom take priority.
export function workspaceAction(event) {
  if (event.defaultPrevented || event.altKey || event.isComposing) return null;
  const target = event.target;
  if (
    target?.isContentEditable ||
    target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')
  )
    return null;

  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key === 'z') return event.shiftKey ? 'redo' : 'undo';
    return key === 'y' ? 'redo' : null;
  }
  if (key === '-') return 'zoomOut';
  return key === '+' || key === '=' ? 'zoomIn' : null;
}

export function useWorkspaceShortcuts(active, { undo, redo }, zoom) {
  useEffect(() => {
    if (!active) return;
    const actions = { undo, redo, zoomOut: () => zoom(-1), zoomIn: () => zoom(1) };
    const onKey = (event) => {
      const action = workspaceAction(event);
      if (!action) return;
      event.preventDefault();
      actions[action]();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, undo, redo, zoom]);
}
