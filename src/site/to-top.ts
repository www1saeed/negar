/**
 * Round "back to top" button for long pages. A ring around it fills with the share of the page
 * already read. The styles are in site.css, which every page loads.
 */
import type { Lang } from '../ui/i18n';

export const TO_TOP_LABEL: Record<Lang, string> = {
  fa: 'بازگشت به بالا',
  en: 'Back to top',
  de: 'Nach oben',
  fr: 'Haut de page',
  es: 'Volver arriba',
  it: 'Torna su',
};

/**
 * Shows the button after one screen and updates the ring. On pages with the converter (#root) it
 * waits until the converter is out of view, so it never covers the editor. It is inlined as
 * `(${toTopClient})()`, so it must not reference anything outside its own body.
 */
export function toTopClient(): void {
  const button = document.querySelector<HTMLButtonElement>('.to-top');
  const ring = button?.querySelector<SVGCircleElement>('.to-top__progress');
  if (!button || !ring) return;
  let frame = 0;
  const measure = () => {
    frame = 0;
    const screen = window.innerHeight;
    const scrollable = document.documentElement.scrollHeight - screen;
    const share = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    const converter = document.getElementById('root');
    const covers = !!converter && converter.getBoundingClientRect().bottom > 0;
    button.classList.toggle('is-visible', window.scrollY > screen && !covers);
    // The circle has pathLength 100.
    ring.style.strokeDashoffset = String(100 - share * 100);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  measure();

  button.addEventListener('click', () => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    // Keyboard users continue from the top. The target is no control, so it leaves the tab order again.
    const target = document.querySelector<HTMLElement>('.site-head, .ihead, #root');
    if (!target) return;
    target.tabIndex = -1;
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
    target.focus({ preventScroll: true });
  });
}

/** Button and script, placed at the end of the body. */
export function toTop(lang: Lang): string {
  const label = TO_TOP_LABEL[lang];
  return `<button type="button" class="to-top" aria-label="${label}" title="${label}">
      <svg class="to-top__ring" viewBox="0 0 48 48" aria-hidden="true"><circle class="to-top__track" cx="24" cy="24" r="19.5"/><circle class="to-top__progress" cx="24" cy="24" r="19.5" pathLength="100"/></svg>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>
    </button>
    <script>(${toTopClient.toString()})();</script>`;
}
