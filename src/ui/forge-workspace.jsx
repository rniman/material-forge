import React, { useState } from 'react';
import { NoiseForgeFinal } from './app.jsx';
import { CustomMaterialWorkspace } from './custom-material-workspace.jsx';
import { WORKSPACE_HELP } from '../data/help.js';

export function ForgeWorkspace({ initialMode = 'custom', initialMaterial = 'brick' } = {}) {
  const [mode, setMode] = useState(initialMode === 'texture' ? 'texture' : 'custom');
  return <div className="app-shell">
    <nav className="mode-switch" aria-label="작업 모드">
      <button type="button" aria-pressed={mode === 'custom'} onClick={() => setMode('custom')}>
        <span>{WORKSPACE_HELP.material.name}</span><small>{WORKSPACE_HELP.material.purpose}</small>
      </button>
      <button type="button" aria-pressed={mode === 'texture'} onClick={() => setMode('texture')}>
        <span>{WORKSPACE_HELP.texture.name}</span><small>{WORKSPACE_HELP.texture.purpose}</small>
      </button>
    </nav>
    <div className="mode-host" hidden={mode !== 'custom'}><CustomMaterialWorkspace active={mode === 'custom'} initialMaterial={initialMode === 'brick' ? 'brick' : initialMaterial} /></div>
    <div className="mode-host" hidden={mode !== 'texture'}><NoiseForgeFinal active={mode === 'texture'} /></div>
  </div>;
}
