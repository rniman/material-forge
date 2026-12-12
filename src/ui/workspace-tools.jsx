import React, { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { CHOICE_THUMBNAILS } from '../data/choice-thumbnails.js';

export const WorkspaceSlots = createContext(null);

export function WorkspaceSlot({ name, active, children }) {
  const slots = useContext(WorkspaceSlots);
  if (!slots?.[name]) return children;
  return active ? createPortal(children, slots[name]) : null;
}

const icons = {
  undo: 'M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2',
  redo: 'm15 5 6 6-6 6m5-6H10a6 6 0 0 0-6 6v2',
  open: 'M3 19V5h7l2 3h8v3M3 19l3-8h16l-3 8Z',
  save: 'M4 4h13l3 3v13H4ZM8 4v6h8V4M8 20v-6h8v6',
  export: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
};

function Icon({ name }) {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>;
}

export function ProjectActions({ active, history, reading, onOpen, onSave, onExport }) {
  return <WorkspaceSlot name="actions" active={active}>
    <div className="project-actions" role="group" aria-label="프로젝트와 이력">
      <button type="button" aria-label="실행 취소 (Undo)" title="실행 취소 (Ctrl+Z)" disabled={!history.state.past.length} onClick={history.undo}>
        <Icon name="undo" />
      </button>
      <button type="button" aria-label="다시 실행 (Redo)" title="다시 실행 (Ctrl+Y)" disabled={!history.state.future.length} onClick={history.redo}>
        <Icon name="redo" />
      </button>
      <button type="button" aria-label="열기 (JSON)" title="열기 (JSON)" onClick={onOpen} disabled={reading}>
        <Icon name="open" /><span>열기</span>
      </button>
      <button type="button" aria-label="프로젝트 저장" title="프로젝트 저장" onClick={onSave}>
        <Icon name="save" /><span>저장</span>
      </button>
      <button type="button" className="export-action" onClick={onExport}><Icon name="export" />내보내기</button>
    </div>
  </WorkspaceSlot>;
}

export function Swatch({ name }) {
  return <span className="sample-swatch" aria-hidden="true" style={{ backgroundImage: 'url(' + CHOICE_THUMBNAILS[name] + ')' }} />;
}
