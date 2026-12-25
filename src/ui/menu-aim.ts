/** O triângulo entre a última posição do rato e a entrada lateral do submenu. */
export const towardSubmenu=(from:{x:number;y:number},to:{x:number;y:number},edge:{left:number;top:number;bottom:number})=>{
 const width=edge.left-from.x,dx=to.x-from.x;if(width<=0||dx<=0||dx>width+8)return false;
 const k=Math.min(1,dx/width),lo=from.y+(edge.top-8-from.y)*k,hi=from.y+(edge.bottom+8-from.y)*k;
 return to.y>=Math.min(lo,hi)&&to.y<=Math.max(lo,hi);
};
