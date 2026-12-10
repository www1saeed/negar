/** Vorbelegungs-Parameter im Hash (#lang=…&text=…), siehe App.tsx. */
const PREFILL = ['lang', 'text'];

/**
 * Ziel-URL beim Sprachwechsel auf einer Landingpage.
 *
 * Vorbelegungs-Parameter werden entfernt: Der aktuelle (ggf. bearbeitete) Entwurf ist bereits
 * gespeichert und darf auf der Zielseite nicht vom ursprünglichen `text` überschrieben werden.
 * Normale Sprungmarken (#faq) und andere Parameter bleiben erhalten.
 */
export function langSwitchUrl(code: string, hash: string): string {
  const h = hash.replace(/^#/, '');
  if (!h.includes('=')) return `/${code}/${h ? `#${h}` : ''}`;
  const params = new URLSearchParams(h);
  for (const k of PREFILL) params.delete(k);
  const rest = params.toString();
  return `/${code}/${rest ? `#${rest}` : ''}`;
}
