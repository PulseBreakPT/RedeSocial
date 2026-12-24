import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn((_op: string, _input: unknown) => Promise.resolve(null)));
vi.mock('../api/backend', () => ({ rpc }));
import { flushSeen, useSeen } from './seen';

type Fire = (e: { isIntersecting: boolean; intersectionRatio: number; intersectionRect: { height: number }; rootBounds: { height: number } }[]) => void;
let fire: Fire, watched: Element | undefined;
beforeEach(() => { rpc.mockClear(); watched = undefined; vi.stubGlobal('IntersectionObserver', class { constructor(cb: Fire) { fire = cb; } observe(el: Element) { watched = el; } disconnect() {} }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function Post() { const ref = useRef<HTMLElement>(null); useSeen(ref, 'p1'); return <article ref={ref} style={{ display: 'contents' }}><div data-testid="cartao" /></article>; }
const view = (ratio: number, height: number) => fire([{ isIntersecting: ratio > 0, intersectionRatio: ratio, intersectionRect: { height }, rootBounds: { height: 800 } }]);
const at = (ms: number) => vi.spyOn(performance, 'now').mockReturnValue(ms);

it('vigia o cartão e não o elemento sem caixa', () => { const { getByTestId } = render(<Post />); expect(watched).toBe(getByTestId('cartao')); });
it('conta um cartão mais alto do que o ecrã e envia ao sair', async () => { const { unmount } = render(<Post />); at(1000); view(0.2, 400); at(4000); unmount(); await flushSeen(); expect(rpc).toHaveBeenCalledWith('seen', { list: [{ id: 'p1', ms: 3000 }] }); });
it('não conta o que só espreita', async () => { const { unmount } = render(<Post />); at(1000); view(0.1, 60); at(4000); unmount(); await flushSeen(); expect(rpc).not.toHaveBeenCalled(); });
