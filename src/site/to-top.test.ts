// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LANGS } from '../ui/i18n';
import { toTop, toTopClient } from './to-top';

const button = () => document.querySelector<HTMLButtonElement>('.to-top')!;
const shown = () => button().classList.contains('is-visible');
const left = () => Number(document.querySelector<SVGCircleElement>('.to-top__progress')!.style.strokeDashoffset);
let scrollTo: ReturnType<typeof vi.fn>;

function scroll(y: number, height = 5000) {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: height });
  window.dispatchEvent(new Event('scroll'));
}

function start(before = '<header class="ihead"><a href="/">Negar</a></header>') {
  document.body.innerHTML = before + toTop('en').replace(/<script>.*<\/script>/s, '');
  // Run the source text, as the page does.
  new Function(`(${toTopClient.toString()})();`)();
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => { run(0); return 0; });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('innerHeight', 1000);
  scrollTo = vi.fn();
  vi.stubGlobal('scrollTo', scrollTo);
  scroll(0);
});
afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ''; });

it('appears after one screen and hides again at the top', () => {
  start();
  expect(shown()).toBe(false);
  scroll(900);
  expect(shown()).toBe(false);
  scroll(1100);
  expect(shown()).toBe(true);
  scroll(0);
  expect(shown()).toBe(false);
});

it('fills the ring with the share of the page already read', () => {
  start();
  expect(left()).toBe(100);
  scroll(2000);
  expect(left()).toBe(50);
  scroll(4100);
  expect(left()).toBe(0);
});

it('stays hidden while the converter is on screen', () => {
  start('<div id="root"></div>');
  let bottom = 200;
  document.getElementById('root')!.getBoundingClientRect = () => ({ bottom }) as DOMRect;
  scroll(1500);
  expect(shown()).toBe(false);
  bottom = -1;
  scroll(1800);
  expect(shown()).toBe(true);
});

it('scrolls up and moves focus to the header without adding a tab stop', () => {
  start();
  scroll(3000);
  button().click();
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  const header = document.querySelector<HTMLElement>('.ihead')!;
  expect(document.activeElement).toBe(header);
  header.blur();
  expect(header.hasAttribute('tabindex')).toBe(false);
});

it('jumps without animation for reduced motion', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  start();
  button().click();
  expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
});

it('has a label in every language', () => {
  const labels = LANGS.map(({ code }) => toTop(code).match(/aria-label="([^"]+)"/)?.[1]);
  expect(labels.every(Boolean)).toBe(true);
  expect(new Set(labels).size).toBe(LANGS.length);
});
