/** Reserved same-origin review path. No access decision derives from this value. */
export const REVIEW_BASE='/__lusorae_review/app/' as const;
export const REVIEW_RESERVED='/__lusorae_review/' as const;
export const reviewPath=(path:string,review:boolean)=>review?REVIEW_BASE.slice(0,-1)+path:path;
