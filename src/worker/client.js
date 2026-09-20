const bundledSource=typeof __MATERIAL_FORGE_WORKER__==='string'?__MATERIAL_FORGE_WORKER__:'';
export const abortError=()=>Object.assign(new Error('작업을 취소했습니다.'),{name:'AbortError'});

export function browserWorker() {
  if(!bundledSource||typeof Worker==='undefined')throw new Error('Worker를 시작할 수 없습니다. 빌드된 HTML을 지원 브라우저에서 다시 여세요.');
  const url=URL.createObjectURL(new Blob([bundledSource],{type:'text/javascript'}));
  try{return new Worker(url);}finally{URL.revokeObjectURL(url);}
}

export class WorkerClient {
  constructor(factory=browserWorker,timeout=300000) {this.factory=factory;this.timeout=timeout;this.serial=0;this.worker=null;this.pending=null;}
  request(job,onProgress=()=>{}) {
    if(this.pending)this.cancel();
    return new Promise((resolve,reject)=>{
      const id=++this.serial;
      try {
        if(!this.worker)this.worker=this.factory();
        const worker=this.worker;
        const timer=setTimeout(()=>this.fail(new Error('계산 제한 시간(5분)을 넘었습니다. 해상도·AO 반경·Octaves를 줄여 재시도하세요.')),this.timeout);
        this.pending={id,resolve,reject,timer};
        worker.onmessage=({data})=>{
          if(this.worker!==worker||this.pending?.id!==data.id)return;
          if(data.type==='progress'){
            try { onProgress(data.status); }
            catch(error) { this.fail(error); }
            return;
          }
          if(data.type==='error'){this.fail(new Error(data.message));return;}
          if(data.type==='result'){
            clearTimeout(this.pending.timer);this.pending=null;resolve(data.result);
          }
        };
        worker.onerror=event=>this.worker===worker&&this.fail(new Error(event.message||'Worker 실행 실패. 재시도하세요.'));
        worker.onmessageerror=()=>this.worker===worker&&this.fail(new Error('Worker 결과를 읽지 못했습니다. 재시도하세요.'));
        worker.postMessage({id,job});
      } catch(error){this.fail(error);reject(error);}
    });
  }
  fail(error) {
    if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(error);this.pending=null;}
    this.worker?.terminate();this.worker=null;
  }
  cancel(){this.fail(abortError());}
  dispose(){this.cancel();}
}
