import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import InquiryForm from '@/components/features/InquiryForm';
import { track } from '@vercel/analytics';
import { GUIDE } from '@/lib/insights/registry';

jest.mock('@vercel/analytics', () => ({ track: jest.fn() }));

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
  sessionStorage.clear();
  (track as jest.Mock).mockReset();
});

// С3: «Кто вы» and consent are required.
function whoAndConsent(role = 'Investor', consent = /^I agree/) {
  fireEvent.click(screen.getByLabelText(role));
  fireEvent.click(screen.getByLabelText(consent));
}

function fill() {
  fireEvent.change(screen.getByLabelText(/^Name/), {
    target: { value: 'Li Wei' },
  });
  fireEvent.change(screen.getByLabelText(/ID \/ number \/ email/), {
    target: { value: 'liwei_88' },
  });
  whoAndConsent();
}

describe('InquiryForm', () => {
  it('stores the guide source path without the query and tracks the slug', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;
    render(<InquiryForm locale="en" guideSlug={GUIDE.geologicalMap} />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }));
    await screen.findByText('Inquiry sent');
    expect(
      JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body).sourcePath
    ).toBe(`/en/insights/${GUIDE.geologicalMap}`);
    expect(track).toHaveBeenCalledWith(
      'inquiry_submit',
      expect.objectContaining({ guide: GUIDE.geologicalMap })
    );
  });
  it('posts the inquiry with the area code and shows success', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;
    render(<InquiryForm locale="en" leadCode="AU-508A4C" />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }));
    expect(await screen.findByText('Inquiry sent')).toBeInTheDocument();
    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('/api/inquiries');
    expect(JSON.parse(init.body)).toMatchObject({
      name: 'Li Wei',
      contact: 'liwei_88',
      channel: 'whatsapp',
      leadCode: 'AU-508A4C',
      locale: 'en',
      website: '',
    });
  });

  it('defaults to WeChat for Chinese visitors', () => {
    render(<InquiryForm locale="zh" />);
    expect((screen.getByLabelText('联系方式') as HTMLSelectElement).value).toBe(
      'wechat'
    );
  });

  it('disables the button while sending', async () => {
    let resolve: (v: unknown) => void = () => {};
    global.fetch = jest.fn(
      () => new Promise((r) => (resolve = r))
    ) as unknown as typeof fetch;
    render(<InquiryForm locale="en" />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }));
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
    resolve({ status: 200, json: async () => ({ success: true }) });
    await screen.findByText('Inquiry sent');
  });

  it('offers the typed text for WhatsApp when sending failed', async () => {
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER = '70000000000';
    global.fetch = jest.fn().mockResolvedValue({
      status: 500,
      json: async () => ({ success: false, error: 'failed' }),
    }) as unknown as typeof fetch;
    render(<InquiryForm locale="en" leadCode="AU-508A4C" />);
    fill();
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }));
    const link = await screen.findByRole('link', {
      name: 'Send this text on WhatsApp',
    });
    const text = decodeURIComponent(link.getAttribute('href') ?? '');
    expect(text).toContain('AU-508A4C');
    expect(text).toContain('Li Wei');
    expect(text).toContain('liwei_88');
    delete process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  });

  it('explains rate limiting', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 429,
      json: async () => ({ success: false }),
    }) as unknown as typeof fetch;
    render(<InquiryForm locale="en" />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/Too many inquiries/)
    );
  });

  it('tracks the validated service topic without reading edited message text', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;
    render(
      <InquiryForm
        locale="en"
        serviceTopic="analytics"
        initialMessage="Analytics"
      />
    );
    fill();
    fireEvent.change(screen.getByLabelText(/^Message/), {
      target: { value: 'Please call me at a private number' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }));
    await screen.findByText('Inquiry sent');
    expect(track).toHaveBeenCalledWith('inquiry_submit', {
      locale: 'en',
      lead: '',
      channel: 'whatsapp',
      request: 'info',
      role: 'investor',
      topic: 'analytics',
    });
    expect(JSON.stringify((track as jest.Mock).mock.calls)).not.toContain(
      'private number'
    );
  });

  it('sends first landing attribution and stays successful when analytics throws', async () => {
    window.history.replaceState({}, '', '/zh/contact');
    sessionStorage.setItem(
      'qaznedr_attribution',
      JSON.stringify({
        capturedAt: Date.now(),
        utm: {
          source: 'baidu',
          landing_path: '/zh/leads',
          referrer_host: 'baidu.com',
        },
      })
    );
    (track as jest.Mock).mockImplementation(() => {
      throw new Error('analytics failed');
    });
    global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;
    render(<InquiryForm locale="zh" leadCode="AU-508A4C" />);
    fireEvent.change(screen.getByLabelText('姓名'), {
      target: { value: 'Li Wei' },
    });
    fireEvent.change(screen.getByLabelText('微信号 / 电话 / 邮箱 （选填）'), {
      target: { value: 'liwei_88' },
    });
    whoAndConsent('投资者', /^我同意/);
    fireEvent.click(screen.getByRole('button', { name: '提交咨询' }));
    expect(await screen.findByText('咨询已提交')).toBeInTheDocument();
    expect(
      JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body).utm
    ).toEqual({
      source: 'baidu',
      landing_path: '/zh/leads',
      referrer_host: 'baidu.com',
    });
    window.history.replaceState({}, '', '/');
  });
});

it('prefills the approved service topic but allows the visitor to edit their message', async () => {
  global.fetch = jest
    .fn()
    .mockResolvedValue({ status: 200, json: async () => ({ success: true }) });
  render(<InquiryForm locale="en" initialMessage="Licensing" />);
  const message = screen.getByLabelText(/^Message/);
  expect(message).toHaveValue('Licensing');
  fireEvent.change(message, {
    target: { value: 'Licensing: please discuss the documents' },
  });
  fill();
  fireEvent.click(screen.getByRole('button', { name: 'Send inquiry' }));
  await screen.findByText('Inquiry sent');
  expect(
    JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body).message
  ).toBe('Licensing: please discuss the documents');
});

it('matches the contact keyboard and autofill to the chosen channel without changing any text', () => {
  const { container } = render(<InquiryForm locale="ru" />);
  const textBefore = container.textContent;
  const contact = screen.getByLabelText('ID / номер / email (необязательно)');
  const placeholderBefore = contact.getAttribute('placeholder');
  const select = screen.getByLabelText('Как с вами связаться');
  const expectField = (type: string, inputMode: string, auto: string) => {
    expect(contact).toHaveAttribute('type', type);
    expect(contact).toHaveAttribute('inputmode', inputMode);
    expect(contact).toHaveAttribute('autocomplete', auto);
  };

  // WhatsApp is the default for Russian visitors.
  expect(select).toHaveValue('whatsapp');
  expectField('tel', 'tel', 'tel');
  fireEvent.change(contact, { target: { value: '+7 700 000 00 00' } });
  fireEvent.change(select, { target: { value: 'phone' } });
  expectField('tel', 'tel', 'tel');
  fireEvent.change(select, { target: { value: 'email' } });
  expectField('email', 'email', 'email');
  fireEvent.change(select, { target: { value: 'telegram' } });
  expectField('text', 'text', 'on');
  fireEvent.change(select, { target: { value: 'wechat' } });
  expectField('text', 'text', 'on');
  // The typed value survives a channel switch.
  expect(contact).toHaveValue('+7 700 000 00 00');

  // Labels, placeholder and the rest of the copy are unchanged.
  expect(screen.getByLabelText('ID / номер / email (необязательно)')).toBe(
    contact
  );
  expect(contact.getAttribute('placeholder')).toBe(placeholderBefore);
  expect(container.textContent).toBe(textBefore);
});

describe('InquiryForm С3: request, who you are, consent', () => {
  const ok = () =>
    (global.fetch = jest.fn().mockResolvedValue({
      status: 200,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch);

  it('sends an NDA request with the role and consent, and counts it', async () => {
    ok();
    render(<InquiryForm locale="ru" leadCode="QN-201" />);
    fireEvent.change(screen.getByLabelText(/^Имя/), {
      target: { value: 'Арман' },
    });
    fireEvent.click(screen.getByLabelText('Запросить NDA'));
    expect(screen.getByText(/соглашение о неразглашении/)).toBeInTheDocument();
    whoAndConsent('Подрядчик', /^Согласен\(на\)/);
    fireEvent.click(screen.getByRole('button', { name: 'Отправить заявку' }));
    await screen.findByText('Заявка отправлена');
    expect(
      JSON.parse((global.fetch as jest.Mock).mock.calls[0][1].body)
    ).toMatchObject({
      leadCode: 'QN-201',
      request: 'nda',
      role: 'contractor',
      consent: true,
    });
    expect(track).toHaveBeenCalledWith(
      'inquiry_submit',
      expect.objectContaining({
        lead: 'QN-201',
        request: 'nda',
        role: 'contractor',
      })
    );
  });

  it('offers no NDA without an object, and requires role and consent', () => {
    render(<InquiryForm locale="en" />);
    expect(screen.queryByLabelText('Request an NDA')).toBeNull();
    expect(screen.getByLabelText('Investor')).toBeRequired();
    expect(screen.getByLabelText(/^I agree/)).toBeRequired();
    expect(
      screen.getByRole('link', { name: 'privacy policy' })
    ).toHaveAttribute('href', '/en/legal/privacy');
  });
});
