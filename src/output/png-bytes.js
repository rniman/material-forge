import { zlibSync } from 'fflate';

const crcTable=Uint32Array.from({length:256},(_,index)=>{
  let crc=index;for(let bit=0;bit<8;bit++)crc=(crc&1)?0xedb88320^(crc>>>1):crc>>>1;return crc>>>0;
});
export function crc32(bytes) {
  let crc=0xffffffff;for(const byte of bytes)crc=crcTable[(crc^byte)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;
}
function chunk(type,data) {
  const bytes=new Uint8Array(data.length+12),view=new DataView(bytes.buffer);
  view.setUint32(0,data.length);bytes.set(new TextEncoder().encode(type),4);bytes.set(data,8);
  view.setUint32(data.length+8,crc32(bytes.subarray(4,data.length+8)));return bytes;
}
export function encodePng(pixels,size) {
  if(!Number.isInteger(size)||size<1||size>2048||pixels.length!==size*size*4)throw new Error('PNG 크기 또는 RGBA 길이가 잘못되었습니다.');
  const header=new Uint8Array(13),view=new DataView(header.buffer);
  view.setUint32(0,size);view.setUint32(4,size);header[8]=8;header[9]=6;
  const scanlines=new Uint8Array(size*(size*4+1));
  for(let y=0;y<size;y++)scanlines.set(pixels.subarray(y*size*4,(y+1)*size*4),y*(size*4+1)+1);
  const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlibSync(scanlines,{level:6})),chunk('IEND',new Uint8Array())];
  const result=new Uint8Array(parts.reduce((sum,part)=>sum+part.length,0));
  let offset=0;for(const part of parts){result.set(part,offset);offset+=part.length;}return result;
}
