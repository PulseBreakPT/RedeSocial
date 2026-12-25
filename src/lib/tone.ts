// Doze cores passadas a uma imagem de quatro por três: o navegador, ao esticá-la, faz o desfoque.
export function toneImage(hex: string): string | undefined {
  if (!/^[0-9a-f]{72}$/.test(hex)) return undefined; const b = new Uint8Array(54 + 36), v = new DataView(b.buffer);
  b[0] = 66; b[1] = 77; v.setUint32(2, 90, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true); v.setInt32(18, 4, true); v.setInt32(22, 3, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, 36, true);
  // As filas vão de baixo para cima e as cores ao contrário: azul, verde, vermelho.
  for (let i = 0; i < 12; i++) for (let k = 0; k < 3; k++) b[54 + (2 - (i >> 2)) * 12 + (i % 4) * 3 + 2 - k] = parseInt(hex.slice(i * 6 + k * 2, i * 6 + k * 2 + 2), 16);
  return `url("data:image/bmp;base64,${btoa(String.fromCharCode(...b))}")`;
}
