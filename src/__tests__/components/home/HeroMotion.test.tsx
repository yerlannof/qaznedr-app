import { act, render } from '@testing-library/react';
import HeroMotion, {
  WIDE_FROM_PX,
  type HeroMotionSpec,
} from '@/components/home/HeroMotion';

const SPEC: HeroMotionSpec = {
  kind: 'video',
  wide: {
    sources: [
      { src: '/m/wide.webm', type: 'video/webm' },
      { src: '/m/wide.mp4', type: 'video/mp4' },
    ],
    poster: '/m/wide.webp',
  },
  tall: {
    sources: [{ src: '/m/tall.mp4', type: 'video/mp4' }],
    poster: '/m/tall.webp',
  },
};

let ioCb: IntersectionObserverCallback = () => {};
const media = (q: Record<string, boolean>) =>
  ((query: string) => ({
    matches: Object.entries(q).some(([k, v]) => v && query.includes(k)),
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;

function setConnection(c: object | undefined) {
  Object.defineProperty(navigator, 'connection', {
    value: c,
    configurable: true,
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  window.matchMedia = media({ [`min-width: ${WIDE_FROM_PX}px`]: true });
  setConnection(undefined);
  (global.IntersectionObserver as unknown as jest.Mock).mockImplementation(
    (cb: IntersectionObserverCallback) => {
      ioCb = cb;
      return {
        observe: jest.fn(),
        unobserve: jest.fn(),
        disconnect: jest.fn(),
      };
    }
  );
  jest
    .spyOn(HTMLMediaElement.prototype, 'play')
    .mockImplementation(() => Promise.resolve());
  jest.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const settle = () =>
  act(() => {
    window.dispatchEvent(new Event('load'));
    jest.advanceTimersByTime(5000);
  });

describe('HeroMotion (slow 3D turn of the hero block, ЗАДАЧИ 12.12)', () => {
  it('adds nothing while no motion is configured', () => {
    const { container } = render(<HeroMotion motion={null} />);
    settle();
    expect(container.innerHTML).toBe('');
  });

  it('adds nothing before the page has loaded and gone idle (first frame = the still)', () => {
    const { container } = render(<HeroMotion motion={SPEC} />);
    expect(container.querySelector('video')).toBeNull();
  });

  it('then adds a muted looping inline video that loads nothing up front', () => {
    const { container } = render(<HeroMotion motion={SPEC} />);
    settle();
    const v = container.querySelector('video')!;
    expect(v).not.toBeNull();
    expect(v.muted).toBe(true);
    expect(v.loop).toBe(true);
    expect(v).toHaveAttribute('playsinline');
    expect(v).toHaveAttribute('preload', 'none');
    expect(v).toHaveAttribute('aria-hidden', 'true');
    expect(
      [...v.querySelectorAll('source')].map((x) => x.getAttribute('src'))
    ).toEqual(['/m/wide.webm', '/m/wide.mp4']);
    expect(v).toHaveAttribute('poster', '/m/wide.webp');
  });

  it('takes the tall cut on a phone', () => {
    window.matchMedia = media({ 'max-width: 767px': true });
    const { container } = render(<HeroMotion motion={SPEC} />);
    settle();
    expect(container.querySelector('video source')).toHaveAttribute(
      'src',
      '/m/tall.mp4'
    );
  });

  it('keeps the still on a tablet (block behind the headline there)', () => {
    window.matchMedia = media({});
    const { container } = render(<HeroMotion motion={SPEC} />);
    settle();
    expect(container.querySelector('video')).toBeNull();
  });

  it('keeps the phone still when there is no tall cut', () => {
    window.matchMedia = media({ 'max-width: 767px': true });
    const { container } = render(
      <HeroMotion motion={{ kind: 'video', wide: SPEC.wide }} />
    );
    settle();
    expect(container.querySelector('video')).toBeNull();
  });

  it.each([
    [
      'reduced motion',
      () =>
        (window.matchMedia = media({
          'prefers-reduced-motion: reduce': true,
          [`min-width: ${WIDE_FROM_PX}px`]: true,
        })),
    ],
    ['Save-Data', () => setConnection({ saveData: true })],
    ['2g', () => setConnection({ effectiveType: '2g' })],
    ['slow-2g', () => setConnection({ effectiveType: 'slow-2g' })],
  ])('keeps the still picture under %s', (_name, arrange) => {
    arrange();
    const { container } = render(<HeroMotion motion={SPEC} />);
    settle();
    expect(container.querySelector('video')).toBeNull();
  });

  it('plays only while on screen and pauses off screen', () => {
    const { container } = render(<HeroMotion motion={SPEC} />);
    settle();
    const v = container.querySelector('video')!;
    act(() =>
      ioCb(
        [
          {
            target: v,
            isIntersecting: true,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver
      )
    );
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    act(() =>
      ioCb(
        [
          {
            target: v,
            isIntersecting: false,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver
      )
    );
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
  });

  it('stays invisible until the video really plays (no blank flash over the still)', () => {
    const { container } = render(<HeroMotion motion={SPEC} />);
    settle();
    const v = container.querySelector('video')!;
    expect(v).not.toHaveAttribute('data-playing');
    act(() => {
      v.dispatchEvent(new Event('playing'));
    });
    expect(v).toHaveAttribute('data-playing', 'true');
  });
});
