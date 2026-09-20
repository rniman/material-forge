import { createJobRunner } from './jobs.js';
const runner=createJobRunner();
self.onmessage=({data})=>{
  const {id,job}=data;
  try {
    const result=runner.run(job,status=>self.postMessage({id,type:'progress',status}));
    const bytes=result.pixels||result.bytes;
    self.postMessage({id,type:'result',result},[bytes.buffer]);
  } catch(error) {
    self.postMessage({id,type:'error',message:error.message||String(error)});
  }
};
