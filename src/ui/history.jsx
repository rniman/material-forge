import React, { createContext, useCallback, useReducer, useRef, useState } from 'react';
import { createHistory, historyReducer } from '../settings/history.js';

export const HistoryGesture = createContext({ begin() {}, end() {} });

export function useSettingsHistory(defaults, validate, equalPresent) {
  const [state, dispatch] = useReducer((state, action) => historyReducer(state, action, validate, equalPresent), defaults, settings => createHistory(settings, validate));
  const gesture = useRef(null);
  const eventGroup = useRef(null);
  const [interacting,setInteracting]=useState(false);
  const change = useCallback((value, replace = false) => {
    if (!eventGroup.current) {
      eventGroup.current = {};
      queueMicrotask(() => { eventGroup.current = null; });
    }
    dispatch({ type: replace ? 'replace' : 'patch', value, group: gesture.current || eventGroup.current });
  }, []);
  const begin = useCallback(() => { gesture.current = {}; setInteracting(true); }, []);
  const end = useCallback(() => { gesture.current = null; eventGroup.current = null; setInteracting(false); }, []);
  const undo = useCallback(() => { end(); dispatch({ type: 'undo' }); }, [end]);
  const redo = useCallback(() => { end(); dispatch({ type: 'redo' }); }, [end]);
  return { state, change, begin, end, undo, redo, interacting };
}
