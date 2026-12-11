import { createJobRunner } from './jobs.js';
const runner=createJobRunner();
self.onmessage=({data})=>{
  const {id,job}=data;
  try {
    const result=runner.run(job,status=>self.postMessage({id,type:'progress',status}));
    const buffers=result.maps?Object.values(result.maps).map(pixels=>pixels.buffer):[(result.pixels||result.bytes).buffer];
    self.postMessage({id,type:'result',result},buffers);
  } catch(error) {
    self.postMessage({id,type:'error',message:error.message||String(error)});
  }
};
