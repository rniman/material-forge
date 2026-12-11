import { validateSettings } from './schema.js';

export const HISTORY_LIMIT = 100;
export const createHistory = (settings, validate = validateSettings) => ({ present: validate(settings), past: [], future: [], group: null, groupBase: null });
const equal = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => a[key] === b[key]);

export function historyReducer(state, action, validate = validateSettings, equalPresent = equal) {
  if (action.type === 'undo') {
    if (!state.past.length) return state;
    return { present: state.past.at(-1), past: state.past.slice(0, -1), future: [state.present, ...state.future], group: null, groupBase: null };
  }
  if (action.type === 'redo') {
    if (!state.future.length) return state;
    return { present: state.future[0], past: [...state.past, state.present].slice(-HISTORY_LIMIT), future: state.future.slice(1), group: null, groupBase: null };
  }
  if (action.type !== 'patch' && action.type !== 'replace') return state;
  const patch = typeof action.value === 'function' ? action.value(state.present) : action.value;
  const present = validate(action.type === 'replace' ? patch : { ...state.present, ...patch });
  if (equalPresent(present, state.present)) return state;
  const grouped = action.group != null && action.group === state.group && state.groupBase;
  // Keep only the transaction's data, never a chain of older group snapshots.
  const base = grouped ? state.groupBase : { present: state.present, past: state.past, future: state.future };
  const group = action.group ?? null;
  const groupBase = group == null ? null : base;
  // A gesture with no net change must restore both redo and a capped undo list.
  if (equalPresent(present, base.present)) return { ...base, group, groupBase };
  const past = [...base.past, base.present].slice(-HISTORY_LIMIT);
  return { present, past, future: [], group, groupBase };
}
