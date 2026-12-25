/**
 * Small progressive-enhancement script of the information pages. The pages render all content
 * and charts on the server; this script only adds tabs, toggles, tooltips, the score explorer
 * and the table-of-contents highlight. It is inlined as `(${infoClient})()`, so it must not
 * reference anything outside its own body.
 */
export function infoClient(): void {
  const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T & Element>(sel)) as T[];

  // Header strip on phones: show the current page. Works in both directions.
  const pages = document.querySelector<HTMLElement>('.inav ul');
  const here = pages?.querySelector<HTMLElement>('[aria-current]');
  if (pages && here) {
    const strip = pages.getBoundingClientRect();
    const item = here.getBoundingClientRect();
    pages.scrollLeft += item.left + item.width / 2 - (strip.left + strip.width / 2);
  }

  // Tabs: [role=tablist] with [role=tab][aria-controls]; works for the pipeline, trace and tables.
  const selectTab = (tab: HTMLElement, focus = false) => {
    const list = tab.closest('[role=tablist]');
    if (!list) return;
    for (const t of $$<HTMLElement>('[role=tab]', list)) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls') || '');
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
  };
  for (const list of $$<HTMLElement>('[role=tablist]')) {
    const tabs = $$<HTMLElement>('[role=tab]', list);
    const initial = tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0];
    if (initial) selectTab(initial);
    list.addEventListener('click', (e) => {
      const tab = (e.target as HTMLElement).closest<HTMLElement>('[role=tab]');
      if (tab) {
        selectTab(tab);
        list.dispatchEvent(new CustomEvent('tabchange', { bubbles: true }));
      }
    });
    list.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement as HTMLElement);
      if (i < 0) return;
      const rtl = getComputedStyle(list).direction === 'rtl';
      const next = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (next === undefined && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault();
      const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (next ?? 0) + tabs.length) % tabs.length;
      selectTab(tabs[j], true);
    });
  }

  // Pipeline autoplay.
  for (const btn of $$<HTMLButtonElement>('[data-play]')) {
    const list = document.getElementById(btn.dataset.play || '');
    if (!list) continue;
    let timer = 0;
    const stop = () => {
      window.clearInterval(timer);
      timer = 0;
      btn.textContent = btn.dataset.labelPlay || '▶';
      btn.setAttribute('aria-pressed', 'false');
    };
    btn.addEventListener('click', () => {
      if (timer) return stop();
      btn.textContent = btn.dataset.labelPause || '❚❚';
      btn.setAttribute('aria-pressed', 'true');
      const step = () => {
        const tabs = $$<HTMLElement>('[role=tab]', list);
        const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
        selectTab(tabs[(i + 1) % tabs.length]);
      };
      step();
      timer = window.setInterval(step, 2800);
    });
    list.addEventListener('click', stop);
  }

  // Chart / table views and data variants inside a figure.
  for (const viz of $$<HTMLElement>('.viz')) {
    viz.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-view], button[data-set-variant]');
      if (!b || !viz.contains(b)) return;
      const group = b.parentElement!;
      for (const o of $$<HTMLButtonElement>('button', group)) o.setAttribute('aria-pressed', String(o === b));
      if (b.dataset.view) viz.classList.toggle('is-table', b.dataset.view === 'table');
      if (b.dataset.setVariant) {
        for (const v of $$<HTMLElement>('[data-variant]', viz)) v.hidden = v.dataset.variant !== b.dataset.setVariant;
      }
    });
    const first = viz.querySelector<HTMLButtonElement>('button[data-set-variant][aria-pressed=true]');
    if (first) for (const v of $$<HTMLElement>('[data-variant]', viz)) v.hidden = v.dataset.variant !== first.dataset.setVariant;
  }

  // Tooltips for [data-tip].
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  const place = (x: number, y: number) => {
    const r = tip.getBoundingClientRect();
    tip.style.left = `${Math.min(window.innerWidth - r.width - 8, Math.max(8, x + 14))}px`;
    tip.style.top = `${Math.max(8, y - r.height - 12)}px`;
  };
  document.addEventListener('pointerover', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
    if (!el) return;
    tip.innerHTML = el.dataset.tip || '';
    tip.classList.add('is-on');
    place(e.clientX, e.clientY);
  });
  document.addEventListener('pointermove', (e) => {
    if (tip.classList.contains('is-on')) place(e.clientX, e.clientY);
  });
  document.addEventListener('pointerout', (e) => {
    const el = (e.target as HTMLElement).closest('[data-tip]');
    if (el && !el.contains(e.relatedTarget as Node)) tip.classList.remove('is-on');
  });

  // Candidate rows choose which alignment table is shown.
  document.addEventListener('click', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-matrix]');
    if (!row) return;
    const panel = row.closest('.trace__panel');
    if (!panel) return;
    for (const r of $$<HTMLElement>('[data-matrix]', panel)) r.setAttribute('aria-selected', String(r === row));
    for (const m of $$<HTMLElement>('[data-matrix-id]', panel)) m.hidden = m.dataset.matrixId !== row.dataset.matrix;
  });
  document.addEventListener('keydown', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-matrix]');
    if (row && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      row.click();
    }
  });

  // Score explorer: score = cost + w × log10(rank + 1).
  const ex = document.getElementById('explorer');
  if (ex) {
    const cost = ex.querySelector<HTMLInputElement>('#x-cost')!;
    const rank = ex.querySelector<HTMLInputElement>('#x-rank')!;
    const out = (id: string) => ex.querySelector<HTMLElement>(`[data-out=${id}]`)!;
    const marker = ex.querySelector<HTMLElement>('.scale__marker')!;
    const w = Number(ex.dataset.weight);
    const confident = Number(ex.dataset.confident);
    const fallback = Number(ex.dataset.fallback);
    const max = Number(ex.dataset.max);
    const fmt = new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 2, minimumFractionDigits: 2 });
    const fmtInt = new Intl.NumberFormat(document.documentElement.lang);
    const update = () => {
      const c = Number(cost.value);
      // The rank slider is logarithmic: 0 … 30,000.
      const r = Math.round(10 ** Number(rank.value) - 1);
      const rarity = w * Math.log10(r + 1);
      out('cost').textContent = fmt.format(c);
      out('rank').textContent = fmtInt.format(r);
      out('rarity').textContent = fmt.format(rarity);
      out('score').textContent = fmt.format(c + rarity);
      const v = c <= confident ? 'confident' : c <= fallback ? 'fallback' : c <= max ? 'candidate' : 'dropped';
      const verdict = out('verdict');
      verdict.textContent = ex.dataset[`v${v[0].toUpperCase()}${v.slice(1)}`] || v;
      marker.style.left = `${(Math.min(c, max) / max) * 100}%`;
    };
    cost.addEventListener('input', update);
    rank.addEventListener('input', update);
    update();
  }

  // Highlight the current section in the table of contents.
  const links = $$<HTMLAnchorElement>('.itoc a');
  if (links.length && 'IntersectionObserver' in window) {
    const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const en of entries) (en.isIntersecting ? visible.add(en.target.id) : visible.delete(en.target.id));
        const first = [...byId.keys()].find((id) => visible.has(id));
        if (first) for (const [id, a] of byId) a.classList.toggle('is-active', id === first);
      },
      { rootMargin: '-80px 0px -55% 0px' },
    );
    for (const id of byId.keys()) {
      const s = document.getElementById(id);
      if (s) io.observe(s);
    }
  }

  // Animate bars into view once.
  const bars = $$<HTMLElement>('.hb__bar');
  if (bars.length && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const b of bars) {
      b.dataset.w = b.style.getPropertyValue('--w');
      b.style.setProperty('--w', '0%');
    }
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        for (const b of $$<HTMLElement>('.hb__bar', en.target)) b.style.setProperty('--w', b.dataset.w || '0%');
        io.unobserve(en.target);
      }
    }, { threshold: 0.15 });
    for (const v of $$<HTMLElement>('.viz')) io.observe(v);
  }
}
