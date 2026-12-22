import { after, NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { inquirySchema, isLikelySpam } from '@/lib/inquiries/schema';
import { createThrottle } from '@/lib/inquiries/throttle';
import { notifyTelegramWithRetry } from '@/lib/inquiries/deliver';
import { logSealedInquiry } from '@/lib/inquiries/sealed-copy';
import {
  formatInquiryMessage,
  NO_CONTACT,
  NOT_STORED_NOTE,
  storedMessage,
} from '@/lib/inquiries/notify';

export const dynamic = 'force-dynamic';

const allow = createThrottle({ limit: 5, windowMs: 10 * 60 * 1000 });

function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || req.headers.get('x-real-ip') || 'unknown';
}

// Public, login-free inquiry capture → inquiries table (service role only).
export async function POST(req: NextRequest): Promise<NextResponse> {
  if (!allow(clientIp(req))) {
    return NextResponse.json(
      { success: false, error: 'rate_limited' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: 'invalid' },
      { status: 400 }
    );
  }

  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: 'invalid' },
      { status: 400 }
    );
  }
  const input = parsed.data;

  // Pretend success so bots get no signal.
  if (isLikelySpam(input)) return NextResponse.json({ success: true });

  let id: string | null = null;
  try {
    const svc = await createServiceClient();
    const { data, error } = await (svc as any)
      .from('inquiries')
      .insert({
        lead_code: input.leadCode ?? null,
        name: input.name,
        company: input.company || null,
        country: input.country || null,
        channel: input.channel,
        contact: input.contact || NO_CONTACT, // the column is NOT NULL, 3–160 chars
        message: storedMessage(input),
        locale: input.locale,
        source_path: input.sourcePath || null,
        utm: input.utm ?? null,
      })
      .select('id')
      .single();
    if (!error && data) id = data.id;
  } catch {
    // Same as an insert error: handled below.
  }

  if (!id) {
    // The database did not take it (21.12.2026). Keep an encrypted copy in the
    // server log first, then wait for Telegram: "accepted" is said only if it
    // was delivered.
    logSealedInquiry(input);
    const delivered = await notifyTelegramWithRetry(
      `${NOT_STORED_NOTE}\n\n${formatInquiryMessage(input, 'нет')}`,
      { context: { inquiryId: 'not-stored' } }
    ).catch(() => false);
    return delivered
      ? NextResponse.json({ success: true })
      : NextResponse.json({ success: false, error: 'failed' }, { status: 500 });
  }
  const inquiryId = id;

  // The inquiry is saved; Telegram (with one retry) runs after the response.
  const text = formatInquiryMessage(input, inquiryId);
  const task = () =>
    notifyTelegramWithRetry(text, { context: { inquiryId } }).catch(
      () => undefined
    );
  try {
    after(task);
  } catch {
    // Outside a request scope (tests, scripts) there is no after(); run detached.
    void task();
  }
  return NextResponse.json({ success: true });
}
