// Saber se alguém acabou de chegar, para lhe mostrar primeiro o essencial.
import { useGet } from '../api/queries';

const NONE = { skip: [] };
/** Enquanto houver primeiros passos por dar. */
export const useNew = () => !!useGet('getStart', NONE).data;
/** Já se sabe se chegou agora ou não. */
export const useNewReady = () => !useGet('getStart', NONE).isPending;
