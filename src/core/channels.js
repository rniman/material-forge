export function inspectChannel(pixels,channel) {
  if(channel==='rgba')return pixels;
  const index=['r','g','b','a'].indexOf(channel);
  if(index<0)throw new Error('알 수 없는 채널입니다.');
  const result=new Uint8ClampedArray(pixels.length);
  for(let offset=0;offset<pixels.length;offset+=4){result[offset]=result[offset+1]=result[offset+2]=pixels[offset+index];result[offset+3]=255;}
  return result;
}
