// Stored outputType values are a subset of the selectable export maps.
export const BASE_MAPS = Object.freeze(['height', 'normal', 'ao', 'curvature', 'edge']);
export const OUTPUT_MAPS = Object.freeze([...BASE_MAPS, 'colorRamp', 'packed']);
export const PACK_CHANNELS = Object.freeze(['R', 'G', 'B', 'A']);

export function packingPatch(preset) {
  const patch = {};
  for (const channel of PACK_CHANNELS) {
    const key = channel.toLowerCase();
    patch['pack' + channel] = preset[key];
    patch['packInv' + channel] = Boolean(preset['i' + key]);
  }
  return patch;
}

export function mapAdjustments(settings) {
  const sources = settings.useChannelPack
    ? PACK_CHANNELS.map(channel => settings['pack' + channel])
    : [settings.outputType];
  return {
    normal: sources.some(source => ['normal', 'normalR', 'normalG', 'normalB'].includes(source)),
    ao: sources.includes('ao'),
    curvature: sources.includes('curvature') || sources.includes('edge'),
  };
}
