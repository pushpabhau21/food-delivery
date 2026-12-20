import { describe, it, expect, vi, afterEach } from 'vitest';
import { dataUrlToFile, saveOrShareQr, isIOSDevice } from '../saveQr.js';

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';

// Base64 of the bytes 1,2,3,4,5 — a tiny deterministic "PNG" payload.
const PNG_DATA_URL = 'data:image/png;base64,AQIDBAU=';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('dataUrlToFile', () => {
  it('gives the file the right name, type and size', () => {
    const file = dataUrlToFile(PNG_DATA_URL, 'DHK-TEST-payment-QR.png');
    expect(file.name).toBe('DHK-TEST-payment-QR.png');
    expect(file.type).toBe('image/png');
    expect(file.size).toBe(5); // 5 bytes decoded from the base64 payload
  });

  it('takes the MIME type from the data URL', () => {
    const file = dataUrlToFile('data:image/jpeg;base64,AQIDBAU=', 'photo.jpg');
    expect(file.type).toBe('image/jpeg');
    expect(file.size).toBe(5);
  });
});

describe('saveOrShareQr', () => {
  it('on iPhone, shares the file through navigator.share when the platform can share files', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      userAgent: IPHONE_UA,
      canShare: (opts) => Array.isArray(opts?.files) && opts.files.length > 0,
      share,
    });

    const result = await saveOrShareQr(PNG_DATA_URL, 'DHK-TEST-payment-QR.png');
    expect(result).toBe('shared');
    expect(share).toHaveBeenCalledTimes(1);
    const arg = share.mock.calls[0][0];
    expect(arg.title).toBe('Payment QR code');
    expect(arg.files[0].name).toBe('DHK-TEST-payment-QR.png');
    expect(arg.files[0].type).toBe('image/png');
  });

  it('ignores an AbortError from the share sheet (user cancelled)', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    vi.stubGlobal('navigator', { userAgent: IPHONE_UA, canShare: () => true, share });

    await expect(saveOrShareQr(PNG_DATA_URL, 'a.png')).resolves.toBe('cancelled');
  });

  it('falls back to a download when sharing is not available', async () => {
    const anchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('navigator', { userAgent: IPHONE_UA, canShare: () => false });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    });

    const result = await saveOrShareQr(PNG_DATA_URL, 'b.png');
    expect(result).toBe('downloaded');
    expect(anchor.href).toBe(PNG_DATA_URL);
    expect(anchor.download).toBe('b.png');
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(anchor.remove).toHaveBeenCalledTimes(1);
  });

  it('falls back to a download when share fails with a real error', async () => {
    const share = vi.fn().mockRejectedValue(new TypeError('share failed'));
    const anchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('navigator', { userAgent: IPHONE_UA, canShare: () => true, share });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    });

    const result = await saveOrShareQr(PNG_DATA_URL, 'c.png');
    expect(result).toBe('downloaded');
    expect(anchor.click).toHaveBeenCalledTimes(1);
  });

  it('on Android never opens the share sheet — it downloads straight to the phone', async () => {
    const share = vi.fn();
    const anchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('navigator', { userAgent: ANDROID_UA, canShare: () => true, share });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    });

    const result = await saveOrShareQr(PNG_DATA_URL, 'd.png');
    expect(result).toBe('downloaded');
    expect(share).not.toHaveBeenCalled();
    expect(anchor.download).toBe('d.png');
    expect(anchor.click).toHaveBeenCalledTimes(1);
  });
});

describe('isIOSDevice', () => {
  it('detects iPhone and iPadOS, not Android or desktop', () => {
    expect(isIOSDevice({ userAgent: IPHONE_UA })).toBe(true);
    expect(isIOSDevice({ userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true);
    expect(isIOSDevice({ userAgent: ANDROID_UA, platform: 'Linux armv8l', maxTouchPoints: 5 })).toBe(false);
    expect(isIOSDevice({ userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false);
    expect(isIOSDevice(null)).toBe(false);
  });
});