// UI actions preserve the existing settings format and generator behavior.
export function currentMap(settings) {
  if (settings.useChannelPack) return 'packed';
  return settings.useColorRamp && settings.outputType === 'height' ? 'colorRamp' : settings.outputType;
}

export function selectMap(map) {
  if (map === 'packed') return {useChannelPack: true};
  return {useChannelPack: false, useColorRamp: map === 'colorRamp', outputType: map === 'colorRamp' ? 'height' : map};
}

export function resetParameters(defaults) {
  return {generatorMode: defaults.generatorMode, seamless: defaults.seamless};
}
