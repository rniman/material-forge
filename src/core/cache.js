export function stableKey(value) {
  if (Array.isArray(value)) return `[${value.map(stableKey).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${stableKey(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

export class ByteCache {
  constructor(limit = 64 * 1024 * 1024) { this.limit=limit; this.bytes=0; this.entries=new Map(); this.hits=0; this.misses=0; }
  memo(key, create) {
    if(this.entries.has(key)) {
      const value=this.entries.get(key);this.entries.delete(key);this.entries.set(key,value);this.hits++;return value;
    }
    this.misses++;
    const value=create();
    if(value.byteLength>this.limit)return value;
    while(this.bytes+value.byteLength>this.limit&&this.entries.size) {
      const first=this.entries.keys().next().value;this.bytes-=this.entries.get(first).byteLength;this.entries.delete(first);
    }
    this.entries.set(key,value);this.bytes+=value.byteLength;return value;
  }
}

export function heightKey(params,size) {
  const {outputType,normalStrength,aoRadius,aoIntensity,curvatureStrength,channelMode,invert,useColorRamp,colorRampPreset,useChannelPack,packChannels,...height}=params;
  return `height:${size}:${stableKey(height)}`;
}

export function derivedKey(params,size,kind) {
  const strength=kind==='normal'?[params.normalStrength]:kind==='ao'?[params.aoRadius,params.aoIntensity]:[params.curvatureStrength];
  return `${heightKey(params,size)}:${kind}:${stableKey(strength)}`;
}
