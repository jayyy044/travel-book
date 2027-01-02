const LONGEST = 1600;
/** Null for a file that is not a readable picture. Otherwise shrinks a photo to what the scrapbook can show: a phone photo takes about 48 MB once opened at full size. */
export async function shrink(file: File): Promise<Blob | null> {
  try {
    const full = await createImageBitmap(file), k = LONGEST / Math.max(full.width, full.height);
    if (k >= 1) { full.close(); return file; }
    const c = new OffscreenCanvas(Math.round(full.width * k), Math.round(full.height * k)), x = c.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); // JPEG (Safari cannot write WebP) has no transparency
    x.drawImage(full, 0, 0, c.width, c.height);
    full.close();
    return await c.convertToBlob({ type: 'image/jpeg', quality: 0.86 });
  } catch { // a broken file, or a kind such as SVG that only an <img> can open
    const img = new Image(), url = URL.createObjectURL(file);
    img.src = url;
    try { await img.decode(); return file; } catch { return null; } finally { URL.revokeObjectURL(url); }
  }
}
