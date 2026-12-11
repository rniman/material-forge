// UI descriptions only. These values never enter generation or saved projects.
export const MATERIAL_MAP_DETAILS = Object.freeze({
  baseColor: Object.freeze({ label: 'Base Color', title: '표면 색상', purpose: '조명을 제외한 표면 고유의 색', space: 'sRGB', accent: '#efbc88' }),
  height: Object.freeze({ label: 'Height', title: '높이', purpose: '표면의 높고 낮은 형태', space: 'Linear', accent: '#8dbdf5' }),
  normal: Object.freeze({ label: 'Normal', title: '표면 방향', purpose: '빛에 반응하는 요철 방향', space: 'Linear', accent: '#b3a7ee' }),
  roughness: Object.freeze({ label: 'Roughness', title: '반사 거칠기', purpose: '반사가 퍼지는 정도 · 높을수록 거침', space: 'Linear', accent: '#9bd7b2' }),
  ao: Object.freeze({ label: 'AO', title: '차폐', purpose: '주변 높이에 의한 차폐 추정 · 밝을수록 비차폐', space: 'Linear', accent: '#d5b9de' }),
  packed: Object.freeze({ label: 'Packed', title: '채널 데이터', purpose: 'R/G/B/A에 배치한 서로 다른 데이터', space: 'Linear · RGBA', accent: '#e1c286' }),
});

// Main shape controls stay small; every other field remains in advanced settings.
export const SURFACE_CORE_FIELDS = Object.freeze({
  stone: Object.freeze(['count', 'irregularity', 'jointWidth', 'surfaceRelief', 'damage']),
  concrete: Object.freeze(['aggregateAmount', 'poreSize', 'surfaceRelief']),
  tile: Object.freeze(['columns', 'rows', 'jointWidth', 'surfaceRelief']),
});
