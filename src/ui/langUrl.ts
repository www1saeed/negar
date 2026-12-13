/** Draft and language parameters in the URL fragment. */
const PREFILL = ['lang', 'text'];

/**
 * Destination URL when changing a landing page's language.
 *
 * Drop the original draft parameters because the current editor draft is
 * already stored and must stay intact after navigation.
 * Preserve anchors such as #faq and unrelated parameters.
 */
export function langSwitchUrl(code: string, hash: string): string {
  const h = hash.replace(/^#/, '');
  if (!h.includes('=')) return `/${code}/${h ? `#${h}` : ''}`;
  const params = new URLSearchParams(h);
  for (const k of PREFILL) params.delete(k);
  const rest = params.toString();
  return `/${code}/${rest ? `#${rest}` : ''}`;
}
