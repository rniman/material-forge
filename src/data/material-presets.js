const recipe = (name, geometry, mapSettings) => ({ name, geometry, mapSettings });

export const MATERIAL_PRESETS = {
  brick: [
    recipe('낡은 적벽돌',
      { columns: 4, rows: 10, mortarWidth: 0.12, mortarDepth: 0.8, damage: 0.75, surfaceRelief: 0.62 },
      { brickColor: '#a34e36', mortarColor: '#b5a48e', damageColor: '#d38a60', roughness: 0.88, colorVariation: 0.3 }),
    recipe('긴 회색 벽돌',
      { columns: 3, rows: 14, mortarWidth: 0.045, mortarDepth: 0.32, damage: 0.04, surfaceRelief: 0.14 },
      { brickColor: '#858886', mortarColor: '#555956', damageColor: '#a7a8a0', roughness: 0.55, colorVariation: 0.07 }),
  ],
  stone: [
    recipe('거친 현무암',
      { count: 8, irregularity: 0.95, jointWidth: 0.065, damage: 0.62, surfaceRelief: 0.72 },
      { surfaceColor: '#444b4c', jointColor: '#282d2c', damageColor: '#667071', roughness: 0.92 }),
    recipe('밝은 석회암 판석',
      { count: 4, irregularity: 0.42, jointWidth: 0.028, bevelWidth: 0.06, heightVariation: 0.12, damage: 0.12, surfaceRelief: 0.18 },
      { surfaceColor: '#c7b798', jointColor: '#817968', damageColor: '#ddceb1', roughness: 0.62 }),
  ],
  concrete: [
    recipe('노출 골재',
      { aggregateScale: 14, aggregateSize: 0.82, aggregateAmount: 0.86, poreSize: 0.45, surfaceRelief: 0.5 },
      { surfaceColor: '#ada598', aggregateColor: '#585650', roughness: 0.92 }),
    recipe('연마 콘크리트',
      { aggregateScale: 32, aggregateSize: 0.28, aggregateAmount: 0.32, poreSize: 0.12, poreDepth: 0.08, surfaceRelief: 0.04 },
      { surfaceColor: '#9a9b95', aggregateColor: '#7e827b', roughness: 0.34, aggregateRoughness: 0.3 }),
  ],
  tile: [
    recipe('청록 유광 모자이크',
      { columns: 12, rows: 12, jointWidth: 0.075, heightVariation: 0.04, surfaceRelief: 0.02 },
      { surfaceColor: '#388a86', jointColor: '#dacfc0', roughness: 0.12, colorVariation: 0.14 }),
    recipe('무광 테라코타',
      { columns: 4, rows: 4, jointWidth: 0.09, bevelWidth: 0.065, heightVariation: 0.21, surfaceRelief: 0.38 },
      { surfaceColor: '#b56e4f', jointColor: '#96846d', roughness: 0.84, colorVariation: 0.18 }),
  ],
};

export function materialPresetPatch(preset, defaults, current) {
  return {
    geometry: { ...defaults.geometry, ...preset.geometry, seed: current.geometry.seed },
    mapSettings: { ...defaults.mapSettings, ...preset.mapSettings, normalY: current.mapSettings.normalY },
  };
}
