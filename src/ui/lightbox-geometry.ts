/** Layout measures ignore CSS transforms (CSSOM View). Apply the same quarter-turn and fit as the visible image, then the requested zoom. */
export function photoGeometry(width:number,height:number,stageWidth:number,stageHeight:number,turn:number,z:number){
  if(width<=0||height<=0||stageWidth<=0||stageHeight<=0)return {fit:1,x:0,y:0};
  const sideways=turn%180!==0,w=sideways?height:width,h=sideways?width:height;
  const fit=sideways?Math.min(1,stageWidth/w,stageHeight/h):1;
  return {fit,x:Math.max(0,(w*fit*z-stageWidth)/2),y:Math.max(0,(h*fit*z-stageHeight)/2)};
}
