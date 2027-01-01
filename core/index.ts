import { addOps, early } from './motor';
import { rare } from './raro';
import { late } from './tarde';
import './weather';

const rest = { ...rare, ...late };
addOps(rest);
export const ops = { ...early, ...rest };
export type Ops = typeof ops;
export type OpName = keyof Ops;
export type In<K extends OpName> = Parameters<Ops[K]['run']>[1];
export type Out<K extends OpName> = Awaited<ReturnType<Ops[K]['run']>>;

export { call, Fault, type Ctx } from './motor';
export * from './types';
