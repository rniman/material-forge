import React, { useEffect, useRef, useState } from 'react';
import { BrickWorkspace } from './brick-workspace.jsx';
import { MATERIAL_TYPES } from '../settings/material-types.js';

export function CustomMaterialWorkspace({ active = true, initialMaterial = 'brick', onPaneChange } = {}) {
  const [material, setMaterial] = useState(MATERIAL_TYPES.includes(initialMaterial) ? initialMaterial : 'brick');
  const host = useRef(null);
  const restoreGeneratorFocus = useRef(false);
  const select = value => {
    if (MATERIAL_TYPES.includes(value) && value !== material) {
      restoreGeneratorFocus.current = true;
      setMaterial(value);
    }
  };
  useEffect(() => {
    if (restoreGeneratorFocus.current) {
      host.current?.querySelector('.material-generator-host:not([hidden]) .material-generator-choice [aria-pressed="true"]')?.focus();
      restoreGeneratorFocus.current = false;
    }
  }, [material]);
  // Each mounted generator owns its settings/history/files/view.
  // Only the selected generator receives active preview, keyboard and WebGL work.
  return <div className="material-workspace" ref={host}>
    {MATERIAL_TYPES.map(type => <section key={type} className="material-generator-host" aria-label={type === 'custom' ? 'Custom 자유 조합 작업' : `${type[0].toUpperCase() + type.slice(1)} 전용 재질 작업`} hidden={material !== type}>
      <BrickWorkspace material={type} active={active && material === type} onMaterialChange={select} onPaneChange={onPaneChange} />
    </section>)}
  </div>;
}
