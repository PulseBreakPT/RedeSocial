import { addOps, early } from './motor';
import { late } from './tarde';
import './weather';

addOps(late);
export const ops = { ...early, ...late };
export type Ops = typeof ops;
export type OpName = keyof Ops;
export type In<K extends OpName> = Parameters<Ops[K]['run']>[1];
export type Out<K extends OpName> = Awaited<ReturnType<Ops[K]['run']>>;

export { call, Fault, type Ctx } from './motor';
export * from './types';
