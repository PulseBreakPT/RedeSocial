// Uma fila por recurso e por conta: fallback apenas para a última intenção falhada.
export class OptimisticLane<T> {
 private tail=Promise.resolve();private serial=0;private confirmed:T;
 constructor(initial:T){this.confirmed=initial;}
 enqueue(next:T,send:()=>Promise<unknown>,apply:(v:T)=>void,failed:(e:unknown)=>void,done:(success:boolean,latest:boolean)=>void){
  const generation=++this.serial;apply(next);
  this.tail=this.tail.then(async()=>{let success=false;try{await send();this.confirmed=next;success=true;}catch(e){if(generation===this.serial){apply(this.confirmed);failed(e);}}finally{done(success,generation===this.serial);}});
  return this.tail;
 }
}
