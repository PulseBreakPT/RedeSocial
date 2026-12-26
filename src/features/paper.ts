import * as stylex from '@stylexjs/stylex';
import type { CSSProperties } from 'react';
import { PAPERS } from '../ui/controls';
import { floor } from '../ui/floor';
import './plus.css';

/** O chão de cada tom, para o que é só capa. */
export const paper = (tone: number, ground: number, scale = 1.4) => ({ 'data-mar': 'capa', style: floor(ground, scale) as CSSProperties, paper: stylex.props(PAPERS[tone % PAPERS.length] ?? PAPERS[0]).className ?? '' });
