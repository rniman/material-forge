import React, { useState } from 'react';
import { WorkspaceSlots } from './workspace-tools.jsx';
import { NoiseForgeFinal } from './app.jsx';
import { CustomMaterialWorkspace } from './custom-material-workspace.jsx';
import { WORKSPACE_HELP } from '../data/help.js';

export function ForgeWorkspace({ initialMode = 'custom', initialMaterial = 'brick' } = {}) {
  const [mode, setMode] = useState(initialMode === 'texture' ? 'texture' : 'custom');
  const [pane, setPane] = useState('preview');
  const [actions, setActions] = useState(null);
  const [status, setStatus] = useState(null);
  return <WorkspaceSlots.Provider value={{ actions, status }}>
    <div className="app-shell" data-pane={pane}>
    <header className="app-bar">
    <h1 className="wordmark"><i aria-hidden="true" />Material Forge</h1>
    <nav className="mode-switch" aria-label="작업 모드">
      <button type="button" aria-pressed={mode === 'custom'} onClick={() => setMode('custom')}>
        <span>{WORKSPACE_HELP.material.name}</span><small>{WORKSPACE_HELP.material.purpose}</small>
      </button>
      <button type="button" aria-pressed={mode === 'texture'} onClick={() => setMode('texture')}>
        <span>{WORKSPACE_HELP.texture.name}</span><small>{WORKSPACE_HELP.texture.purpose}</small>
      </button>
    </nav>
    <div className="action-slot" ref={setActions} />
    </header>
    <div className="pane-switch" role="group" aria-label="작은 화면 작업 영역">
      <button type="button" aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}>미리보기</button>
      <button type="button" aria-pressed={pane === 'settings'} onClick={() => setPane('settings')}>설정</button>
    </div>
    <div className="mode-host" hidden={mode !== 'custom'}><CustomMaterialWorkspace active={mode === 'custom'} initialMaterial={initialMode === 'brick' ? 'brick' : initialMaterial} onPaneChange={setPane} /></div>
    <div className="mode-host" hidden={mode !== 'texture'}><NoiseForgeFinal active={mode === 'texture'} onPaneChange={setPane} /></div>
    <footer className="workspace-status" ref={setStatus} />
    </div>
  </WorkspaceSlots.Provider>;
}
