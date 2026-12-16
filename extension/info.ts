const INFO_LANGUAGES = ['fa', 'de'];

/** The website's extension page in the given language, English when it has no page for it. */
export function infoPageUrl(uiLanguage = ''): string {
  const language = uiLanguage.toLowerCase().split(/[-_]/)[0];
  return `https://negar.1irani.com/${INFO_LANGUAGES.includes(language) ? language : 'en'}/extension/`;
}

// The Negar logo (public/logo.svg) with flat colors. Built from DOM nodes because pages with
// Trusted Types refuse HTML strings.
const LOGO_GLYPH = 'M34.81 7.62Q27.93 7.62 23.97 5.27Q20.02 2.93 18.36-0.98Q16.70-4.88 16.70-9.57Q16.70-13.87 17.92-18.80Q19.14-23.73 20.95-28.91L9.08-33.45Q6.69-27.29 5.42-21.07Q4.15-14.84 4.15-9.03Q4.15-0.29 7.42 6.62Q10.69 13.53 17.50 17.55Q24.32 21.58 34.81 21.58Q45.02 21.58 51.98 17.77Q58.94 13.96 62.50 6.91Q66.06-0.15 66.06-9.86Q66.06-16.26 64.94-22.44Q63.82-28.61 61.04-35.94L48-31.05Q50.10-25.93 51.78-20.36Q53.47-14.79 53.47-9.52Q53.47-4.59 51.76-0.73Q50.05 3.13 45.97 5.37Q41.89 7.62 34.81 7.62';
const LOGO_DOT = 'M42.97-37.30L34.18-46.09L25.44-37.30L34.18-28.56';

export function negarLogo(doc: Document, size: number): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 256 256');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  const rect = doc.createElementNS(ns, 'rect');
  for (const [name, value] of [['width', '256'], ['height', '256'], ['rx', '58'], ['fill', '#11705d']]) rect.setAttribute(name, value);
  svg.append(rect);
  for (const [path, fill] of [[LOGO_GLYPH, '#ffffff'], [LOGO_DOT, '#ffc861']]) {
    const shape = doc.createElementNS(ns, 'path');
    shape.setAttribute('fill', fill);
    shape.setAttribute('transform', 'translate(128 134) scale(2.4) translate(-35.1 12.3)');
    shape.setAttribute('d', path);
    svg.append(shape);
  }
  return svg;
}
