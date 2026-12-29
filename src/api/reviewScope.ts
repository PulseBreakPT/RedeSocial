import {reviewPath} from '../../core/reviewPrefix';
/** Build-only opt-in: normal production and existing review retain old URLs. */
export const REVIEW_PREFIX_BUILD=import.meta.env.VITE_REVIEW_PREFIX==='1';
export const remotePath=(path:string,review=REVIEW_PREFIX_BUILD)=>reviewPath(path,review);
