import React from 'react';

export function MaterialComparisonControls({ reference, isReference, canCapture, onCapture, onToggle, onClear, error }) {
  return <section className="material-comparison" aria-label="재질 수정 전후 비교">
    <div className="material-comparison-heading"><h3>수정 전후 비교</h3><span className="material-badge" role="status">{isReference ? '표시: 기준 A' : '표시: 현재 B'}</span></div>
    <div className="material-comparison-actions" role="group" aria-label="재질 비교 조작">
      <button type="button" disabled={!canCapture} onClick={onCapture}>{reference ? '현재 B로 기준 다시 보관' : '현재를 비교 기준 A로 보관'}</button>
      <button type="button" disabled={!reference} aria-pressed={isReference} onClick={onToggle}>{isReference ? '현재 B 보기' : '기준 A 보기'}</button>
      <button type="button" disabled={!reference} onClick={onClear}>비교 해제</button>
    </div>
    {reference ? <p className="control-help">기준 A: Seed {reference.settings.geometry.seed} · 256px 보관. 같은 맵·조명·회전으로 번갈아 확인합니다. 편집·저장·PNG·ZIP은 현재 B를 사용하며, 값을 수정하면 B로 돌아옵니다. 비교 기준은 JSON에 저장하지 않습니다.</p>
      : <p className="control-help">256px 계산 완료 후 기준을 보관하고 값을 수정하세요. 2D 맵·Packed·3D 모두 비교할 수 있습니다.</p>}
    {!canCapture && <p className="control-help">기준 보관은 현재 설정의 256px 계산이 완료되면 사용할 수 있습니다.</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
