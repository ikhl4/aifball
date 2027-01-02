import {parseSSEFrame} from './chat-stream';

function number(value:unknown){
  if(typeof value!=='number' && (typeof value!=='string'||!/^\d+(?:\.\d+)?$/.test(value)))return null;
  const n=Number(value);
  return Number.isFinite(n)&&n>=0?n:null;
}
// One record per provider call including alternate-language retries.
// Only aggregate billing fields and timing are permitted in the log.
export function usageObserver(stage:string,start:number,write:(data:object)=>void){
  const decoder=new TextDecoder();
  let pending='',closed=false,firstMs:number|null=null;
  const elapsed=()=>Math.round(performance.now()-start);
  const end=(status:string,usage?:Record<string,unknown>)=>{
    if(closed)return;
    closed=true;
    const totalMs=elapsed();
    const usd=usage?.currency==='USD'?number(usage.total_price):null;
    write({stage,status,totalMs,firstMs,tokens:number(usage?.total_tokens),usd,
      slow:totalMs>=30000,highCost:usd!==null&&usd>=0.1});
  };
  return {
    chunk(bytes:Uint8Array){
      if(closed)return;
      const frames=(pending+decoder.decode(bytes,{stream:true})).split(/\r?\n\r?\n/);
      pending=(frames.pop()||'').slice(-65536);
      for(const frame of frames){
        const event=parseSSEFrame(frame);
        if(!event)continue;
        if(firstMs===null && ['message','agent_message','message_replace'].includes(String(event.event))&&typeof event.answer==='string'&&event.answer.trim())firstMs=elapsed();
        if(event.event==='error')end('error');
        if(event.event==='message_end')end('complete',(event.metadata as {usage?:Record<string,unknown>})?.usage);
      }
    },
    end,
  };
}
export async function monitorSearch(stage:string,request:()=>Promise<Response>,signal:AbortSignal){
  if(process.env.VERCEL_ENV!=='production')return request();
  const observer=usageObserver(stage,performance.now(),data=>console.info('[AIFBALL_USAGE]',JSON.stringify(data)));
  try{
    const r=await request();
    if(!r.ok||!r.body){observer.end('http_'+r.status);return r;}
    const reader=r.body.getReader();
    const stream=new ReadableStream<Uint8Array>({
      async pull(controller){
        try{
          const {done,value}=await reader.read();
          if(done){observer.end('incomplete');controller.close();return;}
          observer.chunk(value);
          controller.enqueue(value);
        }catch(error){observer.end(signal.aborted?'aborted':'stream_error');controller.error(error);}
      },
      cancel(reason){observer.end('cancelled');return reader.cancel(reason);}
    });
    return new Response(stream,{status:r.status,headers:r.headers});
  }catch(error){observer.end(signal.aborted?'aborted':'network_error');throw error;}
}
