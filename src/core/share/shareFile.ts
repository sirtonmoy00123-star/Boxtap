// Sharing a report or the job CSV (Phase 6): the phone's share sheet with the file and a short message, else a
// download (the screen then says "Saved — attach it in WhatsApp or email").
export type ShareResult = 'shared' | 'downloaded' | 'cancelled';

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function shareFile(file: File, text: string): Promise<ShareResult> {
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name, text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      // iPhone: after a long wait the tap no longer counts. Offer a button to tap (App's share sheet).
      if ((e as Error).name === 'NotAllowedError') {
        window.dispatchEvent(new CustomEvent('boxtap:share-file', { detail: file }));
        return 'shared';
      }
    }
  }
  downloadFile(file);
  return 'downloaded';
}

/** Redraws a picture as a JPEG with a canvas: for PDFs (pdf-lib can't embed WebP), smaller with `small`. */
export async function canvasJpeg(bytes: Uint8Array, small: boolean): Promise<Uint8Array | null> {
  try {
    const bmp = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    const scale = small ? Math.min(1, 220 / bmp.width) : 1;
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', small ? 0.5 : 0.8));
    return out ? new Uint8Array(await out.arrayBuffer()) : null;
  } catch {
    return null;
  }
}
