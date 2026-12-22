/** @jest-environment node */
import { createDecipheriv, createHmac } from 'crypto';
import { gunzipSync } from 'zlib';
import { NextRequest } from 'next/server';

jest.mock('@/lib/supabase/server', () => ({ createServiceClient: jest.fn() }));
jest.mock('@/lib/inquiries/deliver', () => ({
  notifyTelegramWithRetry: jest.fn().mockResolvedValue(true),
}));

import { createServiceClient } from '@/lib/supabase/server';
import { notifyTelegramWithRetry as notifyTelegram } from '@/lib/inquiries/deliver';
import { POST } from '@/app/api/inquiries/route';

const valid = {
  name: 'Li Wei',
  channel: 'wechat',
  contact: 'liwei_88',
  locale: 'zh',
  leadCode: 'AU-508A4C',
  elapsedMs: 9000,
  role: 'investor',
  consent: true,
};

function req(body: unknown, ip: string) {
  return new NextRequest('https://qaznedr.kz/api/inquiries', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

let insert: jest.Mock;

beforeEach(() => {
  insert = jest.fn().mockReturnValue({
    select: () => ({
      single: async () => ({ data: { id: 'uuid-1' }, error: null }),
    }),
  });
  (createServiceClient as jest.Mock).mockResolvedValue({
    from: jest.fn().mockReturnValue({ insert }),
  });
  (notifyTelegram as jest.Mock).mockClear();
});

describe('POST /api/inquiries', () => {
  it('stores a valid inquiry and notifies Telegram', async () => {
    const res = await POST(req(valid, '10.0.0.1'));
    expect(res.status).toBe(200);
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        lead_code: 'AU-508A4C',
        name: 'Li Wei',
        channel: 'wechat',
        contact: 'liwei_88',
        locale: 'zh',
      })
    );
    expect(notifyTelegram).toHaveBeenCalledTimes(1);
    const [text, options] = (notifyTelegram as jest.Mock).mock.calls[0];
    expect(text).toContain('Новая заявка с qaznedr.kz');
    expect(text).toContain('ID: uuid-1');
    expect(options).toEqual({ context: { inquiryId: 'uuid-1' } });
  });

  it('answers the visitor without waiting for Telegram (retry runs after the response)', async () => {
    (notifyTelegram as jest.Mock).mockReturnValueOnce(new Promise(() => {}));
    const res = await POST(req(valid, '10.0.0.6'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(notifyTelegram).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed JSON and invalid bodies with 400', async () => {
    expect((await POST(req('{oops', '10.0.0.2'))).status).toBe(400);
    expect(
      (await POST(req({ ...valid, channel: 'fax' }, '10.0.0.2'))).status
    ).toBe(400);
    expect(insert).not.toHaveBeenCalled();
  });

  it('silently drops honeypot spam', async () => {
    const res = await POST(req({ ...valid, website: 'x' }, '10.0.0.3'));
    expect(res.status).toBe(200);
    expect(insert).not.toHaveBeenCalled();
    expect(notifyTelegram).not.toHaveBeenCalled();
  });

  it('still succeeds when Telegram is down', async () => {
    (notifyTelegram as jest.Mock).mockResolvedValueOnce(false);
    expect((await POST(req(valid, '10.0.0.4'))).status).toBe(200);
    expect(insert).toHaveBeenCalled();
  });

  describe('the database does not take the inquiry (21.12.2026)', () => {
    beforeEach(() => {
      insert.mockReturnValue({
        select: () => ({
          single: async () => ({ data: null, error: { message: 'x' } }),
        }),
      });
    });

    it('sends it to Telegram and says "accepted" once delivered', async () => {
      const res = await POST(req(valid, '10.0.0.5'));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ success: true });
      expect(notifyTelegram).toHaveBeenCalledTimes(1);
      const [text] = (notifyTelegram as jest.Mock).mock.calls[0];
      expect(text).toContain('НЕТ в списке заявок');
      expect(text).toContain('Li Wei');
      expect(text).toContain('liwei_88');
    });

    it('says "failed" when Telegram did not take it either', async () => {
      (notifyTelegram as jest.Mock).mockResolvedValueOnce(false);
      const res = await POST(req(valid, '10.0.0.7'));
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ success: false, error: 'failed' });
    });

    it('leaves an encrypted copy in the server log, without personal data', async () => {
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
      const log = jest.spyOn(console, 'error').mockImplementation(() => {});
      (notifyTelegram as jest.Mock).mockResolvedValueOnce(false);
      await POST(req(valid, '10.0.0.10'));
      const lines = log.mock.calls.map((call) => String(call[0]));
      log.mockRestore();
      expect(lines).toHaveLength(1);
      const [mark, packed] = lines[0].split(' ');
      expect(mark).toBe('inquiry-not-stored-v1');
      expect(lines[0]).not.toMatch(/liwei|Li Wei/);
      const raw = Buffer.from(packed, 'base64');
      const key = createHmac('sha256', 'test-key').update(mark).digest();
      const open = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12));
      open.setAuthTag(raw.subarray(raw.length - 16));
      const plain = Buffer.concat([
        open.update(raw.subarray(12, raw.length - 16)),
        open.final(),
      ]);
      expect(JSON.parse(gunzipSync(plain).toString())).toMatchObject({
        name: 'Li Wei',
        contact: 'liwei_88',
        leadCode: 'AU-508A4C',
      });
    });

    it('handles a client that throws the same way', async () => {
      (createServiceClient as jest.Mock).mockRejectedValue(new Error('down'));
      expect((await POST(req(valid, '10.0.0.8'))).status).toBe(200);
      expect(notifyTelegram).toHaveBeenCalledTimes(1);
    });
  });

  it('logs no copy of an inquiry the database took', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    await POST(req(valid, '10.0.0.11'));
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('returns 429 after 5 requests from one IP within 10 minutes', async () => {
    for (let i = 0; i < 5; i++) await POST(req(valid, '10.0.0.9'));
    expect((await POST(req(valid, '10.0.0.9'))).status).toBe(429);
  });
});
