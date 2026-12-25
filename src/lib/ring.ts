/** Os sons curtos do site. O que os toca só se vai buscar quando há o que tocar. */
export const ring = (k: 'message' | 'notice' | 'sent') => void import('./audio').then((m) => m.sounds[k](), () => {});
