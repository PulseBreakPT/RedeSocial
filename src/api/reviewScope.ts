/** Build-only opt-in: normal production and existing review retain old URLs. */
export const REVIEW_PREFIX_BUILD=import.meta.env.VITE_REVIEW_PREFIX==='1';
// Vite rejects a review build unless BASE_URL is the exact reserved base.
export const remotePath=REVIEW_PREFIX_BUILD?(path:string)=>import.meta.env.BASE_URL.slice(0,-1)+path:(path:string)=>path;
