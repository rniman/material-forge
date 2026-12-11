import { useEffect, useRef, useState } from 'react';
import { WorkerClient } from '../worker/client.js';

export function useWorkerPreview(settings,interacting,enabled=true,kind='preview') {
  const client=useRef(null),generation=useRef(0);
  const [result,setResult]=useState(null);
  const [state,setState]=useState({busy:true,error:'',label:'미리보기 준비'});
  const [retry,setRetry]=useState(0);
  // File name and export resolution do not invalidate preview pixels.
  const {textureName,resolution,...renderSettings}=settings;
  const key=JSON.stringify(renderSettings);
  useEffect(()=>{
    if(!enabled){client.current?.dispose();return;}
    if(!client.current)client.current=new WorkerClient();
    const current=++generation.current;
    let timer;
    if(client.current.pending)client.current.cancel();
    setState({busy:true,error:'',label:interacting?'조작 중 · 96px 초안':'256px 미리보기 계산'});
    const request=async size=>{
      if(current!==generation.current)return;
      try {
        const value=await client.current.request({kind,settings,size});
        if(current!==generation.current)return;
        setResult({...value,key});
        setState({busy:interacting,error:'',label:size===96?'96px 초안 · 조작 후 256px 계산':'256px 미리보기 완료'});
      }catch(error){
        if(current===generation.current&&error.name!=='AbortError')setState({busy:false,error:error.message,label:'미리보기 실패'});
      }
    };
    timer=setTimeout(()=>request(interacting?96:256),interacting?60:100);
    return()=>{generation.current++;clearTimeout(timer);if(client.current?.pending)client.current.cancel();};
  },[key,interacting,retry,enabled,kind]);
  useEffect(()=>()=>client.current?.dispose(),[]);
  const cancel=()=>{generation.current++;client.current?.cancel();setState({busy:false,error:'',cancelled:true,label:'미리보기 취소됨 · 재시도 또는 설정 변경'});};
  return {result,state,cancel,retry:()=>setRetry(value=>value+1),current:result?.key===key&&result?.size===(interacting?96:256)&&result?.kind===kind};
}
