import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { Banner } from './society';

afterEach(cleanup);
it('o cartão de cor diz uma coisa só, e a frase é opcional', () => {
  const { container } = render(<Banner tone={1} title="Está tudo tratado" />); expect(container.textContent).toBe('Está tudo tratado'); expect(container.querySelector('small, span, i')).toBeNull();
});
