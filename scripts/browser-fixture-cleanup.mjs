// Fixture-only cleanup: never use this for installed browser profiles.
import {rm} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';

// Register immediately after spawn: a fast exit must not be missed.
export function trackBrowserClose(child,{termMs=4000,killMs=2000}={}){
 let closed=false;
 const completion=new Promise(resolve=>child.once('close',()=>{closed=true;resolve();}));
 // The caller handles spawn failures; preserve late ChildProcess errors for diagnosis.
 let processError;child.on('error',error=>{processError=error;});
 const within=async(ms)=>{let timer;try{return await Promise.race([completion.then(()=>true),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),ms);})]);}finally{clearTimeout(timer);}};
 const running=()=>child.exitCode===null&&child.signalCode===null&&!closed;
 return async()=>{
  if(closed)return;
  if(running())child.kill('SIGTERM');
  if(await within(termMs))return;
  if(running())child.kill('SIGKILL');
  if(await within(killMs))return;
  throw new Error('Chromium fixture did not close; profile retained.',{cause:processError});
 };
}

// Bounded retries only for the two transient cleanup errors; never waive failures.
export async function removeBrowserFixture(dir,{remove=rm,wait=delay}={}){
 const delays=[100,200,400,800,1200];
 for(let attempt=0;;attempt++){
  try{await remove(dir,{recursive:true,force:true,maxRetries:0});return;}
  catch(error){if(!['ENOTEMPTY','EBUSY'].includes(error?.code)||attempt===delays.length)throw error;await wait(delays[attempt]);}
 }
}

// Ordered disposal of the isolated review fixture: run every independent close,
// retain the profile if any close failed, and preserve the original assertion.
export async function finishReviewFixture(actions,remove,originalFailure){
 const errors=[];
 const clean=async action=>{try{await action();}catch(error){errors.push(error);}};
 for(const action of actions)await clean(action);
 if(!errors.length)await clean(remove);
 if(errors.length){
  if(originalFailure!==undefined)throw new AggregateError([originalFailure,...errors],'Review browser assertion and fixture cleanup both failed.');
  if(errors.length===1)throw errors[0];
  throw new AggregateError(errors,'Review browser fixture cleanup failed.');
 }
}
