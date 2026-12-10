import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ContactChannels from '@/components/features/ContactChannels';
import { track } from '@vercel/analytics';
import { GUIDE } from '@/lib/insights/registry';

jest.mock('@vercel/analytics', () => ({ track: jest.fn() }));

const full = {
  whatsappNumber: '77001234567',
  wechatId: 'qaznedr_holding',
  wechatQrSrc: '/contacts/wechat-qr.png',
  email: 'info@qaznedr.kz',
};

const order = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[data-channel]')).map((n) =>
    n.getAttribute('data-channel')
  );

describe('ContactChannels', () => {
  beforeEach(() => (track as jest.Mock).mockReset());
  it('uses the short guide title in both messenger actions and tracks its slug', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { container } = render(
      <ContactChannels
        config={full}
        locale="zh"
        guideSlug={GUIDE.geologicalDueDiligence}
      />
    );
    const message = new URL(
      screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')!
    ).searchParams.get('text')!;
    expect(message).toContain('地质资料核查');
    expect(message).toContain('qaznedr.kz');
    const copy = container.querySelectorAll(
      '[data-channel="wechat"] button'
    )[1];
    fireEvent.click(copy);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(message));
    expect(track).toHaveBeenCalledWith('contact_context_copy', {
      locale: 'zh',
      lead: '',
      guide: GUIDE.geologicalDueDiligence,
    });
  });
  it('never splits a card code at its hyphen in the WeChat hint and message (п.7б)', () => {
    const { container } = render(
      <ContactChannels config={full} locale="zh" leadCode="QN-201" />
    );
    const kept = [...container.querySelectorAll('span.whitespace-nowrap')].map(
      (n) => n.textContent
    );
    // hint (desktop and phone) and the prepared message
    expect(kept.filter((t) => t === 'QN-201').length).toBeGreaterThanOrEqual(2);
    expect(container.textContent).toContain(
      '我对 qaznedr.kz 上的项目 QN-201 感兴趣'
    );
  });

  it('puts WeChat first for Chinese visitors', () => {
    const { container } = render(
      <ContactChannels config={full} locale="zh" leadCode="AU-1" />
    );
    expect(order(container)).toEqual(['wechat', 'whatsapp', 'email']);
    expect(
      screen.getByAltText('QAZNEDR HOLDING 微信二维码')
    ).toBeInTheDocument();
  });

  it('puts WhatsApp first elsewhere with the area code prefilled', () => {
    const { container } = render(
      <ContactChannels config={full} locale="en" leadCode="AU-1" />
    );
    expect(order(container)[0]).toBe('whatsapp');
    expect(
      screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')
    ).toBe(
      `https://wa.me/77001234567?text=${encodeURIComponent(
        'Hello! I am interested in area AU-1 on qaznedr.kz.'
      )}`
    );
  });

  it('renders nothing for channels that are not configured', () => {
    const { container } = render(
      <ContactChannels
        config={{
          whatsappNumber: null,
          wechatId: null,
          wechatQrSrc: null,
          email: null,
        }}
        locale="ru"
      />
    );
    expect(order(container)).toEqual([]);
  });

  it('keeps the WeChat ID visible when the clipboard API is missing', () => {
    const original = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    render(<ContactChannels config={full} locale="zh" />);
    fireEvent.click(screen.getByRole('button', { name: '复制' }));
    expect(screen.getByText('qaznedr_holding')).toBeInTheDocument();
    Object.defineProperty(navigator, 'clipboard', {
      value: original,
      configurable: true,
    });
  });

  it('shows the copied state after a successful copy', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: jest.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    render(<ContactChannels config={full} locale="zh" />);
    fireEvent.click(screen.getByRole('button', { name: '复制' }));
    expect(await screen.findByText('已复制')).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith(
      'wechat_copy',
      expect.objectContaining({ locale: 'zh', lead: '' })
    );
  });

  it('tracks only successful copies and tracks email context without contact content', async () => {
    const writeText = jest.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    render(
      <ContactChannels
        config={full}
        locale="en"
        leadCode="AU-1"
        serviceTopic="licensing"
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(track).not.toHaveBeenCalledWith('wechat_copy', expect.anything());
    writeText.mockResolvedValue(undefined);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Copy Hello! I am interested in area AU-1 on qaznedr.kz. Licensing',
      })
    );
    await waitFor(() =>
      expect(track).toHaveBeenCalledWith('contact_context_copy', {
        locale: 'en',
        lead: 'AU-1',
        topic: 'licensing',
      })
    );
    const email = screen.getByRole('link', { name: 'info@qaznedr.kz' });
    email.addEventListener('click', (event) => event.preventDefault());
    fireEvent.click(email);
    expect(track).toHaveBeenCalledWith('click_email', {
      locale: 'en',
      lead: 'AU-1',
      topic: 'licensing',
      path: '/',
    });
  });

  it('copies a short source-labelled area message separately from the WeChat ID', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { container } = render(
      <ContactChannels config={full} locale="zh" leadCode="AU-1" />
    );
    const wechat = container.querySelector(
      '[data-channel="wechat"]'
    ) as HTMLElement;
    expect(wechat).toHaveTextContent('AU-1');
    fireEvent.click(
      screen.getByRole('button', {
        name: '复制 您好！我对 qaznedr.kz 上的项目 AU-1 感兴趣。',
      })
    );
    expect(writeText).toHaveBeenCalledWith(
      '您好！我对 qaznedr.kz 上的项目 AU-1 感兴趣。'
    );
    expect(
      await screen.findByRole('button', {
        name: '已复制 您好！我对 qaznedr.kz 上的项目 AU-1 感兴趣。',
      })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '复制' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '复制' }));
    expect(writeText).toHaveBeenCalledWith('qaznedr_holding');
    expect(
      await screen.findByRole('button', { name: '已复制' })
    ).toBeInTheDocument();
  });

  it('includes the area code in email but keeps general email unchanged', () => {
    const { rerender } = render(
      <ContactChannels config={full} locale="en" leadCode="CU-42" />
    );
    const href = screen
      .getByRole('link', { name: 'info@qaznedr.kz' })
      .getAttribute('href')!;
    expect(href).toMatch(/^mailto:info@qaznedr\.kz\?body=/);
    expect(href).toContain('%20');
    expect(href).not.toContain('+');
    expect(new URL(href).searchParams.get('body')).toBe(
      'Hello! I am interested in area CU-42 on qaznedr.kz.'
    );
    rerender(<ContactChannels config={full} locale="en" />);
    expect(
      screen.getByRole('link', { name: 'info@qaznedr.kz' })
    ).toHaveAttribute('href', 'mailto:info@qaznedr.kz');
  });
});

it('preserves the approved service topic in WhatsApp, WeChat copy and email', async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  render(
    <ContactChannels config={full} locale="en" serviceTopic="licensing" />
  );
  expect(
    decodeURIComponent(
      screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')!
    )
  ).toContain('Licensing');
  expect(
    decodeURIComponent(
      screen
        .getByRole('link', { name: 'info@qaznedr.kz' })
        .getAttribute('href')!
    )
  ).toContain('Licensing');
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Copy Hello! I am writing from qaznedr.kz. Licensing',
    })
  );
  expect(writeText).toHaveBeenCalledWith(
    'Hello! I am writing from qaznedr.kz.\nLicensing'
  );
  expect(
    await screen.findByRole('button', {
      name: 'Copied Hello! I am writing from qaznedr.kz. Licensing',
    })
  ).toBeInTheDocument();
});

it.each([
  ['ru', 'Отсканируйте QR-код в WeChat и укажите тему обращения.'],
  ['kz', 'WeChat-та QR-кодты сканерлеп, өтініш тақырыбын көрсетіңіз.'],
  ['en', 'Scan the QR code in WeChat and mention the inquiry topic.'],
  ['zh', '请用微信扫描二维码添加，并注明咨询主题。'],
])(
  'uses the service instruction in %s instead of requesting an absent area code',
  (locale, hint) => {
    render(
      <ContactChannels config={full} locale={locale} serviceTopic="analytics" />
    );
    expect(screen.getByText(hint)).toBeInTheDocument();
  }
);

it.each(['ru', 'kz', 'en', 'zh'])(
  'copies the same source-labelled message as WhatsApp for a general %s inquiry',
  async (locale) => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { container } = render(
      <ContactChannels config={full} locale={locale} />
    );
    const message = new URL(
      screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')!
    ).searchParams.get('text')!;
    const buttons = container.querySelectorAll(
      '[data-channel="wechat"] button'
    );
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[1]);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(message));
    expect(message).toContain('qaznedr.kz');
    expect(message.length).toBeLessThan(100);
    expect(track).toHaveBeenCalledWith('contact_context_copy', {
      locale,
      lead: '',
    });
  }
);

it.each([
  [undefined, 'Ассаляму алейкум! Пишу с сайта qaznedr.kz.'],
  ['AU-1', 'Ассаляму алейкум! Интересует участок AU-1 на qaznedr.kz.'],
])(
  'shows and copies the Russian %s inquiry exactly as linked',
  async (leadCode, expected) => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const { container } = render(
      <ContactChannels config={full} locale="ru" leadCode={leadCode} />
    );
    const linked = new URL(
      screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')!
    ).searchParams.get('text');
    expect(linked).toBe(expected);
    expect(
      container.querySelector('[data-channel="wechat"]')
    ).toHaveTextContent(expected);
    const copy = container.querySelectorAll(
      '[data-channel="wechat"] button'
    )[1];
    fireEvent.click(copy);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expected));
  }
);

it('keeps the approved Russian offer code and NDA wording identical in WhatsApp and WeChat', async () => {
  const preset =
    'Здравствуйте! Интересует объект QN-A01 — щебёночный карьер с ДСК в Алматинской области. Прошу прислать NDA и материалы.';
  const expected = preset.replace(/^Здравствуйте!/, 'Ассаляму алейкум!');
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  const { container } = render(
    <ContactChannels
      config={full}
      locale="ru"
      leadCode="QN-A01"
      message={preset}
    />
  );
  expect(
    new URL(
      screen.getByRole('link', { name: /WhatsApp/ }).getAttribute('href')!
    ).searchParams.get('text')
  ).toBe(expected);
  expect(container.querySelector('[data-channel="wechat"]')).toHaveTextContent(
    expected
  );
  fireEvent.click(
    container.querySelectorAll('[data-channel="wechat"] button')[1]
  );
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(expected));
});

describe('WeChat on a card (design audit п.3/6)', () => {
  it('names the card’s own code, not an example', () => {
    const { container } = render(
      <ContactChannels config={full} locale="zh" leadCode="QN-201" />
    );
    const wechat = container.querySelector('[data-channel="wechat"]')!;
    expect(wechat).toHaveTextContent('QN-201');
    expect(wechat).not.toHaveTextContent('QN-04');
  });

  it('on a phone: copy the ID and open WeChat instead of a QR code', () => {
    const { container } = render(
      <ContactChannels config={full} locale="ru" leadCode="QN-201" />
    );
    const wechat = container.querySelector('[data-channel="wechat"]')!;
    const open = wechat.querySelector('[data-wechat="open"]')!;
    expect(open).toHaveAttribute('href', 'weixin://');
    expect(open).toHaveClass('md:hidden');
    expect(open).toHaveTextContent('Скопировать ID и открыть WeChat');
    expect(wechat.querySelector('img')).toHaveClass('hidden', 'md:block');
    expect(
      wechat.querySelector('[data-wechat="phone-hint"]')
    ).toHaveTextContent('укажите код участка QN-201');
  });

  it('service pages keep the QR code and no open link', () => {
    const { container } = render(<ContactChannels config={full} locale="ru" />);
    const wechat = container.querySelector('[data-channel="wechat"]')!;
    expect(wechat.querySelector('[data-wechat="open"]')).toBeNull();
    expect(wechat.querySelector('img')).not.toHaveClass('hidden');
  });
});
