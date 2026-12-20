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
 * True on iPhone / iPad (including iPadOS, which reports itself as a Mac).
 * Only there the share sheet is the way to reach "Save Image" → Photos.
 */
export function isIOSDevice(nav) {
  if (!nav) return false;
  const ua = String(nav.userAgent || '');
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return nav.platform === 'MacIntel' && Number(nav.maxTouchPoints) > 1;
}

/**
 * Save the QR PNG on the customer's phone.
 *
 * 1. iPhone / iPad: navigator.share with the file — the share sheet has
 *    "Save Image" (Photos). iOS Safari would otherwise put a download in Files.
 * 2. Android and everything else: a normal <a download>, which saves the PNG
 *    straight to the phone (Downloads → shows up in Gallery). No share sheet.
 *    Also used on iOS when share is unavailable or fails with anything but
 *    AbortError.
 *
 * Returns 'shared' | 'downloaded' | 'cancelled'. An AbortError (the user
 * closed the share sheet) is ignored silently → 'cancelled'. Anything else
 * that breaks (e.g. no document) throws so the caller can show an error.
 */
export async function saveOrShareQr(dataUrl, filename) {
  const file = dataUrlToFile(dataUrl, filename);

  // 1. Web Share API — iPhone / iPad only.
  const nav = typeof navigator === 'undefined' ? null : navigator;
  if (isIOSDevice(nav) && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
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