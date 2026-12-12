export const MATERIAL_OPTIONS = Object.freeze([
  { value: 'brick', label: 'Brick (벽돌)', shortLabel: '벽돌' },
  { value: 'stone', label: 'Stone (돌)', shortLabel: '돌' },
  { value: 'concrete', label: 'Concrete (콘크리트)', shortLabel: '콘크리트' },
  { value: 'tile', label: 'Tile (타일)', shortLabel: '타일' },
  { value: 'custom', label: 'Custom (자유 조합)', shortLabel: '자유 조합' },
].map(Object.freeze));
export const MATERIAL_TYPES = Object.freeze(MATERIAL_OPTIONS.map(item => item.value));
export function materialProjectHint(material) {
  const option = MATERIAL_OPTIONS.find(item => item.value === material);
  return `재질 JSON은 ${option ? `Generator → ${option.label}` : '저장한 Generator'}에서, 텍스처 JSON은 텍스처·마스크 도구에서 여세요. 기존 Procedural·예제 파일은 Custom에서 여세요.`;
}
