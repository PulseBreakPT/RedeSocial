/** Doze cores da fotografia, para se ver desfocada antes de chegar. Só vai nas publicações: quem a recebe já podia ver a fotografia. */
export async function toneOf(file: Blob): Promise<string | undefined> {
  try { const bmp = await createImageBitmap(file, { resizeWidth: 4, resizeHeight: 3, resizeQuality: 'medium' }), cv = document.createElement('canvas'); cv.width = 4; cv.height = 3; const g = cv.getContext('2d')!; g.drawImage(bmp, 0, 0, 4, 3); bmp.close(); const d = g.getImageData(0, 0, 4, 3).data; let out = ''; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) out += d[i + k]!.toString(16).padStart(2, '0'); return out; } catch { return undefined; }
}
