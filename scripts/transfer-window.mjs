// Janela de medição passiva: uma transferência só termina no evento do navegador.
// Apenas o servidor sintético local é medido; nada de URLs de terceiros ou dados privados.
export function transferWindow(origin){
  const wanted=new URL(origin).origin;
  let names=new Map(),pending=new Set(),got=[],aborted=[],revision=0,loader;
  function local(url){try{return new URL(url).origin===wanted;}catch{return false;}}
  const label=url=>{const p=new URL(url).pathname; return p.split('/').pop()||'/';};
  return {
    reset(currentLoader){names=new Map();pending=new Set();got=[];aborted=[];revision=0;loader=currentLoader;},
    observe(method,p){
      const id=p.requestId;
      if(method==='Network.requestWillBeSent'){
        // Pedidos com loader explicitamente de outro documento não pertencem a esta visita.
        // Eventos sem loader continuam a ser observados; não omitir pedidos por conveniência.
        if(loader&&p.loaderId&&p.loaderId!==loader)return;
        // CDP pode reutilizar um identificador ao redirecionar. Não perder bytes do salto.
        const old=names.get(id);
        if(old&&p.redirectResponse&&Number.isFinite(p.redirectResponse.encodedDataLength))
          got.push([old[0],p.redirectResponse.encodedDataLength,old[1],p.timestamp]);
        if(local(p.request.url)){names.set(id,[label(p.request.url),p.timestamp,0]);pending.add(id);++revision;}
        else if(pending.delete(id)){names.delete(id);++revision;}
      }else if(method==='Network.dataReceived'&&pending.has(id)){
        const info=names.get(id);if(Number.isFinite(p.encodedDataLength)&&p.encodedDataLength>0)info[2]+=p.encodedDataLength;
      }else if((method==='Network.loadingFinished'||method==='Network.loadingFailed')&&pending.delete(id)){
        const [name,at,partial]=names.get(id); names.delete(id);++revision;
        if(method==='Network.loadingFinished')got.push([name,p.encodedDataLength,at,p.timestamp]);
        else {aborted.push(name);got.push([name,partial,at,p.timestamp??at]);}
      }
    },
    snapshot(){return {revision,pending:[...pending].map(id=>names.get(id)[0]),got:[...got],aborted:[...aborted]};},
  };
}

// The result must refer to a real new document and an observed paint. Missing
// values are not zero cost or zero latency.
export function documentLoader(name,nav){
  if(typeof nav?.errorText==='string'&&nav.errorText)throw Error('Navegação falhou ('+name+'): '+nav.errorText);
  if(typeof nav?.loaderId!=='string'||!nav.loaderId.trim())throw Error('Navegação não confirmou novo documento: '+name+' (loader ausente)');
  return nav.loaderId;
}
export function assertVisitEvidence(name, snapshot, paint){
  if(snapshot.pending.length||!snapshot.got.length||
     snapshot.got.some(([,size,at,end])=>!Number.isFinite(size)||size<0||!Number.isFinite(at)||!Number.isFinite(end)||end<at)||
     !snapshot.got.some(([,size])=>size>0))throw Error('Medição de rede incompleta: '+name);
  if(!Number.isFinite(paint.pintura)||paint.pintura<=0||!Number.isFinite(paint.maior)||paint.maior<=0||
     !Number.isFinite(paint.salto)||paint.salto<0)throw Error('Medição de pintura incompleta: '+name);
}
