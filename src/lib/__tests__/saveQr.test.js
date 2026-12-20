import { describe, it, expect, vi, afterEach } from 'vitest';
import { dataUrlToFile, saveOrShareQr } from '../saveQr.js';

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
  it('shares the file through navigator.share when the platform can share files', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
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
    vi.stubGlobal('navigator', { canShare: () => true, share });

    await expect(saveOrShareQr(PNG_DATA_URL, 'a.png')).resolves.toBe('cancelled');
  });

  it('falls back to a download when sharing is not available', async () => {
    const anchor = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    vi.stubGlobal('navigator', { canShare: () => false });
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
    vi.stubGlobal('navigator', { canShare: () => true, share });
    vi.stubGlobal('document', {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    });

    const result = await saveOrShareQr(PNG_DATA_URL, 'c.png');
    expect(result).toBe('downloaded');
    expect(anchor.click).toHaveBeenCalledTimes(1);
  });
});
