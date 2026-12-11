import { useEffect, useRef, useState } from 'react';
import { BrickFileSession, BRICK_FILE_STATE } from '../output/brick-file-session.js';

export function useBrickFiles(settings, history, fileOptions) {
  const latest = useRef({ settings, history }), session = useRef(null);
  latest.current = { settings, history };
  const [state, setState] = useState(BRICK_FILE_STATE);
  useEffect(() => {
    const current = new BrickFileSession({
      getSettings: () => latest.current.settings,
      onRestore: settings => { latest.current.history.end(); latest.current.history.change(settings, true); },
      onState: setState,
      ...fileOptions,
    });
    session.current = current;
    return () => { current.dispose(); session.current = null; };
  }, [fileOptions]);
  return { ...state, save: () => session.current?.save(), open: file => session.current?.open(file),
    export: (kind, map) => session.current?.export(kind, map), cancel: () => session.current?.cancel(), retry: () => session.current?.retry() };
}
