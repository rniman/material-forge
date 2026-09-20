import test from 'node:test';
import assert from 'node:assert/strict';
import { createHistory, historyReducer, HISTORY_LIMIT } from '../src/settings/history.js';
import { DEFAULTS } from '../src/settings/defaults.js';
import { downloadSettings } from '../src/output/settings-file.js';
import { WorkerClient } from '../src/worker/client.js';

test('Returning a drag to its starting value preserves capped undo and redo across continued dragging', () => {
  let state=createHistory(DEFAULTS);
  for(let seed=100;seed<202;seed++)state=historyReducer(state,{type:'patch',value:{seed}});
  const full=state;
  const group={};
  state=historyReducer(state,{type:'patch',value:{scale:12},group});
  state=historyReducer(state,{type:'patch',value:{scale:full.present.scale},group});
  assert.deepEqual(state.past,full.past);
  assert.equal(state.past.length,HISTORY_LIMIT);
  state=historyReducer(state,{type:'undo'});
  const before=state, secondGroup={};
  for(const scale of [8,10,before.present.scale,14,before.present.scale]) {
    state=historyReducer(state,{type:'patch',value:{scale},group:secondGroup});
  }
  assert.deepEqual(state.past,before.past);
  assert.deepEqual(state.future,before.future);
  assert.deepEqual(historyReducer(state,{type:'redo'}).present,full.present);
  // A later independent edit still discards redo, as normal.
  state=historyReducer(state,{type:'patch',value:{scale:22},group:{}});
  assert.equal(state.future.length,0);
  assert.equal(state.groupBase.groupBase,undefined);
});

test('JSON download releases object URLs when element creation, attachment, click or removal fails', () => {
  for(const phase of ['create','append','click','remove']) {
    let revoked=0;
    const environment={Blob,URL:{createObjectURL(){return 'blob:review';},revokeObjectURL(url){assert.equal(url,'blob:review');revoked++;}},
      setTimeout(fn){fn();},document:{createElement(){if(phase==='create')throw Error(phase);return {click(){if(phase==='click')throw Error(phase);},remove(){if(phase==='remove')throw Error(phase);}};},body:{appendChild(){if(phase==='append')throw Error(phase);}}}};
    assert.throws(()=>downloadSettings(DEFAULTS,'project',environment),new RegExp(phase));
    assert.equal(revoked,1,phase);
  }
});

test('Worker progress consumer failure rejects promptly and allows the next request', async () => {
  let worker;
  const client=new WorkerClient(()=>worker={postMessage(data){this.request=data;},terminate(){this.terminated=true;}});
  try {
    const pending=client.request({},()=>{throw Error('progress failed');});
    const rejected=assert.rejects(pending,/progress failed/);
    const old=worker;
    worker.onmessage({data:{id:worker.request.id,type:'progress',status:{}}});
    await rejected;
    assert.ok(old.terminated);
    assert.equal(client.pending,null);
    const next=client.request({});
    worker.onmessage({data:{id:worker.request.id,type:'result',result:'recovered'}});
    assert.equal(await next,'recovered');
  } finally {client.dispose();}
});
