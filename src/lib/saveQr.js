// saveQr — pure helpers for saving/sharing the payment QR as a PNG file.
// No React, no Firebase: unit-tested in src/lib/__tests__/saveQr.test.js.

/**
 * Turn a `data:...;base64,...` URL into a File with the given name and the
 * MIME type taken from the data URL (image/png for QRCode.toDataURL output).
 */
export function dataUrlToFile(dataUrl, filename) {
  const s = String(dataUrl);
  const comma = s.indexOf(',');
  const header = s.slice(0, comma);
  const body = s.slice(comma + 1);
  const match = header.match(/^data:([^;,]+)/);
  const type = match ? match[1] : 'application/octet-stream';
  const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return new File([bytes], filename, { type });
}

/**
 * Save (or share) the QR PNG on the customer's phone.
 *
 * 1. navigator.share with the file where the platform supports file sharing —
 *    iPhone users pick "Save Image" in the share sheet.
 * 2. Otherwise (or when share fails with anything but AbortError) a normal
 *    <a download> fallback saves the file.
 *
 * Returns 'shared' | 'downloaded' | 'cancelled'. An AbortError (the user
 * closed the share sheet) is ignored silently → 'cancelled'. Anything else
 * that breaks (e.g. no document) throws so the caller can show an error.
 */
export async function saveOrShareQr(dataUrl, filename) {
  const file = dataUrlToFile(dataUrl, filename);

  // 1. Web Share API when it can share files.
  const nav = typeof navigator === 'undefined' ? null : navigator;
  if (nav && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Payment QR code' });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled'; // user closed the sheet
      // any other share failure → fall through to the download fallback
    }
  }

  // 2. Plain download fallback.
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return 'downloaded';
}
