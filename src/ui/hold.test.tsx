import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setPrefs } from '../lib/prefs';
import { HoldButton } from './HoldButton';

beforeEach(() => { vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); setPrefs({ calm: false }); });
afterEach(cleanup);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const setup = () => { const done = vi.fn(); render(<HoldButton onDone={done}>Apagar</HoldButton>); return { done, el: screen.getByRole('button', { name: 'Apagar' }) }; };

it('um toque curto não confirma', async () => { const { done, el } = setup(); fireEvent.pointerDown(el, { button: 0 }); await wait(200); fireEvent.pointerUp(el); fireEvent.click(el, { detail: 1 }); await wait(900); expect(done).not.toHaveBeenCalled(); });
it('manter premido confirma uma só vez, também com o teclado', async () => { const { done, el } = setup(); fireEvent.keyDown(el, { key: 'Enter' }); await wait(1100); fireEvent.keyUp(el, { key: 'Enter' }); expect(done).toHaveBeenCalledOnce(); });
it('com menos movimento basta um toque', () => { setPrefs({ calm: true }); const { done, el } = setup(); fireEvent.click(el, { detail: 1 }); expect(done).toHaveBeenCalledOnce(); });
