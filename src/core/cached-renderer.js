import { ByteCache, stableKey, heightKey, derivedKey } from './cache.js';
import { generateBaseHeights, renderOutput, renderChannelPacked } from './render.js';

export function createRenderer(limit) {
  const cache=new ByteCache(limit);
  const context={
    height:(params,size)=>cache.memo(heightKey(params,size),()=>generateBaseHeights(params,size)),
    derived:(params,size,kind,create)=>cache.memo(derivedKey(params,size,kind),create),
  };
  return {
    cache,
    render(params,size,packed=false) {
      const key=`pixels:${size}:${packed}:${stableKey(params)}`;
      return cache.memo(key,()=>packed?renderChannelPacked(params,size,params.packChannels,context):renderOutput(params,size,context));
    },
  };
}
