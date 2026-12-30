import * as stylex from '@stylexjs/stylex';
import { PAPERS } from '../ui/controls';
import './plus.css';

/** A cor de cada tom, para o que é só capa. */
export const paper = (tone: number) => ({ paper: stylex.props(PAPERS[tone % PAPERS.length] ?? PAPERS[0]).className ?? '' });
