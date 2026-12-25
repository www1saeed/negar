/**
 * Styles of the information pages, inlined into each page. They build on the app's theme
 * variables (--bg, --panel, --ink, --muted, --line, --accent …) from src/ui/styles.css and use
 * logical properties, so the Persian pages mirror correctly.
 *
 * Chart series colors are the first three slots of the validated categorical palette, with
 * their own dark-mode steps.
 */
export const INFO_CSS = `
.info { --s1:#257de0; --s2:#f47230; --s3:#00b894; --grid:color-mix(in srgb, var(--line) 70%, transparent);
  --card-shadow:0 1px 2px rgb(0 0 0 / .04), 0 8px 24px -12px rgb(0 0 0 / .12); --radius:18px; }
@media (prefers-color-scheme: dark) { :root:where(:not([data-theme='light'])) .info { --s1:#338ced; --s2:#e76624; --s3:#00a888; --card-shadow:0 1px 0 rgb(255 255 255 / .03), 0 10px 30px -14px rgb(0 0 0 / .6); } }
:root[data-theme='dark'] .info { --s1:#338ced; --s2:#e76624; --s3:#00a888; --card-shadow:0 1px 0 rgb(255 255 255 / .03), 0 10px 30px -14px rgb(0 0 0 / .6); }

body.info { margin:0; background:var(--bg); color:var(--ink); font-family:var(--ui-font); line-height:1.6; height:auto; overflow:auto; }
html[lang='fa'] body.info { font-family:var(--fa-font); }
.info * { box-sizing:border-box; }
.info a { color:var(--accent); text-underline-offset:.18em; }
.info :focus-visible { outline:2px solid var(--accent); outline-offset:2px; border-radius:6px; }
.info code { font:.9em ui-monospace,'Cascadia Code',Consolas,monospace; padding:1px 6px; border-radius:6px; background:var(--accent-soft); unicode-bidi:isolate; overflow-wrap:anywhere; }
.info .fa { font-family:var(--fa-font); }
.info .wrap { width:min(1180px, 100% - 32px); margin-inline:auto; }
.info .sr-only { position:absolute!important; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.info .skip { position:absolute; inset-inline-start:12px; top:-60px; z-index:20; padding:8px 14px; border-radius:8px; background:var(--accent); color:var(--accent-ink); font-weight:600; }
.info .skip:focus { top:12px; }

/* Header */
.ihead { position:sticky; top:0; z-index:10; backdrop-filter:saturate(1.4) blur(14px); -webkit-backdrop-filter:saturate(1.4) blur(14px);
  background:color-mix(in srgb, var(--bg) 82%, transparent); border-bottom:1px solid color-mix(in srgb, var(--line) 70%, transparent); }
.ihead__bar { display:flex; align-items:center; gap:10px 18px; min-height:58px; flex-wrap:wrap; padding-block:6px; }
.ihead .site-brand { display:inline-flex; align-items:center; gap:8px; font-weight:700; font-size:17px; color:var(--ink); text-decoration:none; }
.ihead .site-brand img { border-radius:7px; }
.ihead .site-brand .fa { color:var(--accent); }
/* The header is sticky, so its menu follows the viewport. */
.ihead .langmenu:popover-open { position:fixed; max-height:calc(100dvh - 56px); overflow-y:auto; }
.inav { flex:1; }
.inav ul { display:flex; flex-wrap:wrap; gap:2px 4px; margin:0; padding:0; list-style:none; }
.inav a { display:inline-block; padding:6px 12px; border-radius:999px; font-size:14px; color:var(--muted); text-decoration:none; transition:background .15s, color .15s; }
.inav a:hover { color:var(--ink); background:var(--accent-soft); }
.inav a[aria-current='page'] { color:var(--accent); background:var(--accent-soft); font-weight:600; }
/* Phones and small tablets: brand and language in one row, the pages in a strip that scrolls sideways.
   Only the strip stays on screen while reading. */
@media (max-width:900px) {
  .ihead { top:-48px; }
  /* Show the first row while the keyboard is in it or its menu is open. */
  .ihead:has(.site-brand:focus-visible, .langmenu-btn:focus-visible, .langmenu a:focus-visible) { top:0; }
  .ihead:has(.langmenu:popover-open) { top:0; }
  .ihead__bar { gap:0 12px; min-height:0; padding-block:0; justify-content:space-between; }
  .ihead .site-brand { min-height:48px; }
  .inav { order:1; flex:0 0 100%; min-width:0; margin-inline:-16px; flex-basis:calc(100% + 32px); }
  .inav ul { flex-wrap:nowrap; overflow-x:auto; overscroll-behavior-x:contain; scrollbar-width:none; padding-inline:16px;
    -webkit-mask-image:linear-gradient(to right, transparent, #000 16px calc(100% - 16px), transparent);
    mask-image:linear-gradient(to right, transparent, #000 16px calc(100% - 16px), transparent); }
  .inav ul::-webkit-scrollbar { display:none; }
  .inav li { flex:none; padding-block:4px; }
  .inav a { display:inline-flex; align-items:center; min-height:36px; padding:0 12px; white-space:nowrap; }
}

/* Hero */
.ihero { position:relative; overflow:hidden; padding-block:56px 40px; isolation:isolate; }
.ihero::before { content:''; position:absolute; inset:-30% -10% auto; height:520px; z-index:-1; pointer-events:none;
  background:radial-gradient(40% 60% at 20% 30%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%),
             radial-gradient(35% 55% at 80% 20%, color-mix(in srgb, var(--s1) 18%, transparent), transparent 70%),
             radial-gradient(30% 50% at 60% 80%, color-mix(in srgb, var(--s3) 14%, transparent), transparent 70%); filter:blur(8px); }
.ihero__meta { display:flex; flex-wrap:wrap; align-items:center; gap:6px 10px; margin:0; }
.ihero__version { color:var(--muted); font-size:13px; font-variant-numeric:tabular-nums; white-space:nowrap; }
.ihero__eyebrow { display:inline-flex; gap:8px; align-items:center; padding:4px 12px; border-radius:999px; border:1px solid color-mix(in srgb, var(--accent) 35%, var(--line));
  background:color-mix(in srgb, var(--panel) 70%, transparent); color:var(--accent); font-size:13px; font-weight:600; }
.ihero h1 { margin:14px 0 12px; font-size:clamp(28px, 4.6vw, 52px); line-height:1.12; letter-spacing:-.025em; max-width:20ch; }
html[lang='fa'] .ihero h1 { letter-spacing:0; line-height:1.4; }
.ihero__lead { max-width:76ch; font-size:clamp(16px, 1.6vw, 18.5px); color:color-mix(in srgb, var(--ink) 86%, var(--muted)); margin:0; }
html[lang='fa'] .ihero__lead { line-height:2; }
.kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px; margin:28px 0 0; padding:0; list-style:none; }
.kpi { padding:16px 18px; border-radius:16px; background:color-mix(in srgb, var(--panel) 85%, transparent); border:1px solid var(--line); box-shadow:var(--card-shadow); }
.kpi__num { display:block; font-size:clamp(24px, 3vw, 32px); font-weight:700; letter-spacing:-.02em; font-variant-numeric:tabular-nums; color:var(--ink); }
.kpi__label { display:block; color:var(--muted); font-size:13.5px; }

@media (max-width:760px) { .ihero { padding-block:22px 28px; } .ihero h1 { font-size:clamp(25px, 7.4vw, 34px); margin-block:10px 8px; } .kpis { margin-top:20px; } }

/* Layout with table of contents */
.ilayout { display:grid; grid-template-columns:minmax(0, 1fr); gap:40px; padding-block:16px 64px; }
@media (min-width:1060px) { .ilayout { grid-template-columns:210px minmax(0, 1fr); } }
.itoc { align-self:start; position:sticky; top:76px; font-size:14px; }
.itoc h2 { font-size:12px; text-transform:uppercase; letter-spacing:.08em; color:var(--muted); margin:0 0 8px; }
html[lang='fa'] .itoc h2 { letter-spacing:0; }
.itoc ol { list-style:none; margin:0; padding:0; border-inline-start:2px solid var(--line); }
.itoc a { display:block; padding:5px 14px; margin-inline-start:-2px; border-inline-start:2px solid transparent; color:var(--muted); text-decoration:none; }
.itoc a:hover { color:var(--ink); }
.itoc a.is-active { color:var(--accent); border-color:var(--accent); font-weight:600; }
@media (max-width:1059px) { .itoc { position:static; } .itoc ol { display:flex; flex-wrap:wrap; gap:4px; border:0; } .itoc a { border:1px solid var(--line); border-radius:999px; padding:4px 12px; margin:0; } }

/* Sections and cards */
.isec { scroll-margin-top:80px; padding-block:8px 36px; }
.isec + .isec { border-top:1px solid var(--line); padding-top:36px; }
.isec > h2 { font-size:clamp(22px, 2.6vw, 30px); letter-spacing:-.015em; margin:0 0 8px; line-height:1.25; }
html[lang='fa'] .isec > h2 { letter-spacing:0; }
.isec > p, .isec__intro { max-width:78ch; color:color-mix(in srgb, var(--ink) 88%, var(--muted)); }
.isec h3 { font-size:18px; margin:28px 0 10px; }
.isec h4 { font-size:16px; margin:0 0 6px; }
.card { background:var(--panel); border:1px solid var(--line); border-radius:var(--radius); padding:20px 22px; box-shadow:var(--card-shadow); }
.grid { display:grid; gap:14px; grid-template-columns:repeat(auto-fill, minmax(min(100%, 270px), 1fr)); margin:18px 0 0; padding:0; list-style:none; }
.grid > li { margin:0; }
.grid h3 { margin:0 0 6px; font-size:16.5px; }
.grid p { margin:0; color:color-mix(in srgb, var(--ink) 84%, var(--muted)); font-size:15px; }
.tag { display:inline-block; padding:2px 9px; border-radius:999px; font-size:12px; font-weight:600; background:var(--accent-soft); color:var(--accent); }
.tag--warn { background:color-mix(in srgb, var(--warn) 14%, transparent); color:var(--warn); }
.checks { list-style:none; padding:0; margin:12px 0 0; display:grid; gap:8px; }
.checks li { position:relative; padding-inline-start:28px; }
.checks li::before { content:'✓'; position:absolute; inset-inline-start:0; top:0; width:20px; height:20px; border-radius:50%; display:grid; place-items:center;
  background:var(--accent-soft); color:var(--accent); font-size:12px; font-weight:700; margin-top:3px; }
.crosses li::before { content:'–'; background:color-mix(in srgb, var(--muted) 18%, transparent); color:var(--muted); }

/* Examples */
.ex { display:flex; flex-wrap:wrap; gap:6px 10px; list-style:none; margin:12px 0 0; padding:0; }
.ex li { display:inline-flex; align-items:center; gap:8px; padding:5px 12px 5px 8px; border:1px solid var(--line); border-radius:12px; background:color-mix(in srgb, var(--panel) 60%, var(--bg)); }
.ex .arrow { color:var(--muted); }
.ex .fa { font-size:17px; color:var(--ink); }
.fa-big { font-family:var(--fa-font); font-size:clamp(22px, 3vw, 30px); font-weight:700; color:var(--accent); }

/* Tables */
.tbl-wrap { overflow-x:auto; margin-top:12px; border:1px solid var(--line); border-radius:14px; background:var(--panel); }
.tbl { width:100%; border-collapse:collapse; font-size:14.5px; font-variant-numeric:tabular-nums; }
.tbl caption { text-align:start; padding:10px 14px; font-weight:600; color:var(--muted); font-size:13px; }
.tbl th, .tbl td { padding:8px 14px; text-align:start; border-top:1px solid var(--line); white-space:nowrap; }
.tbl thead th { border-top:0; color:var(--muted); font-weight:600; font-size:13px; background:color-mix(in srgb, var(--bg) 60%, var(--panel)); }
.tbl td.num, .tbl th.num { text-align:end; }
.tbl tr.is-best td { background:color-mix(in srgb, var(--accent) 9%, transparent); font-weight:600; }

/* Segmented controls and tabs */
.seg { display:inline-flex; padding:3px; border-radius:999px; background:color-mix(in srgb, var(--line) 55%, transparent); gap:2px; flex-wrap:wrap; }
.seg button { border:0; background:transparent; color:var(--muted); font:inherit; font-size:13.5px; padding:5px 14px; border-radius:999px; cursor:pointer; }
.seg button[aria-pressed='true'], .seg button[aria-selected='true'] { background:var(--panel); color:var(--ink); font-weight:600; box-shadow:0 1px 3px rgb(0 0 0 / .12); }
.btn { display:inline-flex; align-items:center; gap:8px; border:1px solid var(--line); background:var(--panel); color:var(--ink); font:inherit; font-size:14px; padding:7px 16px; border-radius:999px; cursor:pointer; text-decoration:none; }
.btn:hover { border-color:var(--accent); }
.btn--primary { background:var(--accent); color:var(--accent-ink)!important; border-color:var(--accent); font-weight:600; }
.btn--primary:hover { filter:brightness(1.08); }
.btn[aria-disabled='true'] { opacity:.6; cursor:default; }

/* Pipeline */
.pipe { margin-top:18px; }
.pipe__stages { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:10px; list-style:none; padding:0; margin:0; counter-reset:stage; }
.pipe__stage { position:relative; }
.pipe__stage:not(:nth-child(4n))::after { content:''; position:absolute; top:28px; inset-inline-end:-10px; width:10px; height:2px; background:var(--line); }
.pipe__btn { width:100%; height:100%; text-align:start; border:1px solid var(--line); border-radius:14px; background:var(--panel); color:var(--ink); padding:12px; cursor:pointer; font:inherit; transition:transform .15s, border-color .15s, box-shadow .15s; }
.pipe__btn:hover { transform:translateY(-2px); border-color:color-mix(in srgb, var(--accent) 50%, var(--line)); }
.pipe__btn[aria-selected='true'] { border-color:var(--accent); box-shadow:0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent); }
.pipe__num { display:grid; place-items:center; width:28px; height:28px; border-radius:50%; background:var(--accent-soft); color:var(--accent); font-weight:700; font-size:13px; margin-bottom:8px; }
.pipe__btn[aria-selected='true'] .pipe__num { background:var(--accent); color:var(--accent-ink); }
.pipe__name { display:block; font-weight:650; font-size:14.5px; }
.pipe__short { display:block; color:var(--muted); font-size:12.5px; line-height:1.35; margin-top:2px; }
.pipe__panel { margin-top:14px; }
.pipe__panel h3 { margin-top:0; }
.pipe__bar { display:flex; justify-content:flex-end; margin-top:12px; }
@media (max-width:900px) { .pipe__stages { grid-template-columns:repeat(auto-fill, minmax(140px, 1fr)); } .pipe__stage::after { display:none; } }

/* Trace explorer */
.chips { display:flex; flex-wrap:wrap; gap:6px; margin:14px 0; }
.chips button { font:13.5px ui-monospace,'Cascadia Code',Consolas,monospace; border:1px solid var(--line); background:var(--panel); color:var(--ink); padding:6px 12px; border-radius:999px; cursor:pointer; }
.chips button[aria-selected='true'] { background:var(--ink); color:var(--bg); border-color:var(--ink); }
.trace { display:grid; gap:14px; grid-template-columns:repeat(auto-fit, minmax(min(100%, 320px), 1fr)); }
.trace .card h3 { margin:0 0 10px; font-size:15px; color:var(--muted); font-weight:600; }
.flow { display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin:0; padding:0; list-style:none; direction:ltr; }
.flow li { display:inline-flex; flex-direction:column; padding:6px 10px; border-radius:10px; background:color-mix(in srgb, var(--bg) 60%, var(--panel)); border:1px solid var(--line); }
.flow li small { color:var(--muted); font-size:11px; }
.flow code { background:none; padding:0; font-size:14px; }
.flow .sep { border:0; background:none; padding:0; color:var(--muted); }
.units { display:flex; flex-wrap:wrap; gap:4px; direction:ltr; margin:4px 0 8px; padding:0; list-style:none; }
.units li { min-width:30px; text-align:center; padding:4px 6px; border-radius:8px; font:600 14px ui-monospace,Consolas,monospace; }
.units .v { background:color-mix(in srgb, var(--s2) 16%, transparent); color:color-mix(in srgb, var(--s2) 70%, var(--ink)); }
.units .c { background:color-mix(in srgb, var(--s1) 16%, transparent); color:color-mix(in srgb, var(--s1) 70%, var(--ink)); }
.hint { color:var(--muted); font-size:13px; margin:4px 0 0; }
.result { display:flex; flex-wrap:wrap; align-items:baseline; gap:10px; }
.trace__wide { grid-column:1 / -1; }
.trace__panel[hidden] { display:none; }
.cand-row { cursor:pointer; }
.cand-row[aria-selected='true'] td { background:color-mix(in srgb, var(--s1) 10%, transparent); }

/* Alignment matrix */
.matrix-wrap { overflow-x:auto; }
.matrix { border-collapse:separate; border-spacing:3px; font:13px ui-monospace,Consolas,monospace; direction:rtl; margin-inline:auto; }
.matrix th { font-weight:700; color:var(--muted); padding:4px 6px; }
.matrix thead th { font-family:var(--fa-font); font-size:18px; color:var(--ink); }
.matrix tbody th { direction:ltr; }
.matrix td { min-width:44px; height:36px; text-align:center; border-radius:8px; background:color-mix(in oklab, var(--s1) var(--h, 0%), var(--panel)); color:var(--ink); position:relative; font-variant-numeric:tabular-nums; }
.matrix td.hot { color:#fff; }
.matrix td.inf { background:transparent; color:var(--muted); }
.matrix td.path { outline:2.5px solid var(--s2); outline-offset:-2.5px; font-weight:700; }
.matrix td.end { box-shadow:0 0 0 3px color-mix(in srgb, var(--s2) 30%, transparent); }
.mlegend { display:flex; flex-wrap:wrap; gap:6px 16px; font-size:13px; color:var(--muted); margin-top:10px; }
.mlegend span::before { content:''; display:inline-block; width:12px; height:12px; border-radius:3px; margin-inline-end:6px; vertical-align:-1px; }
.mlegend .lp::before { outline:2.5px solid var(--s2); outline-offset:-2.5px; }
.mlegend .lh::before { background:linear-gradient(90deg, var(--panel), var(--s1)); }
.steps { list-style:none; margin:10px 0 0; padding:0; display:flex; flex-wrap:wrap; gap:6px; direction:ltr; }
.steps li { font-size:12.5px; padding:3px 9px; border-radius:999px; border:1px solid var(--line); background:color-mix(in srgb, var(--bg) 60%, var(--panel)); }
.steps .m { border-color:color-mix(in srgb, var(--s1) 50%, var(--line)); }
.steps .sp { border-color:color-mix(in srgb, var(--s2) 50%, var(--line)); }
.steps .sc { border-style:dashed; border-color:var(--accent); }
.steps .sf { border-color:color-mix(in srgb, var(--s3) 60%, var(--line)); }

/* Score scale and explorer */
.formula { font:600 clamp(16px, 2vw, 20px) ui-monospace,Consolas,monospace; direction:ltr; text-align:center; padding:18px; border-radius:14px;
  background:linear-gradient(135deg, color-mix(in srgb, var(--accent) 12%, var(--panel)), var(--panel)); border:1px solid var(--line); }
.formula-parts { display:grid; gap:8px; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); margin:12px 0 0; padding:0; list-style:none; font-size:14px; color:var(--muted); }
.formula-parts b { color:var(--ink); font-family:ui-monospace,Consolas,monospace; }
.scale { position:relative; height:54px; margin:26px 8px 8px; direction:ltr; }
.scale__track { position:absolute; inset:18px 0 auto; height:12px; border-radius:999px; overflow:hidden; display:flex; }
.scale__track span { display:block; height:100%; }
.scale__z1 { background:var(--accent); }
.scale__z2 { background:color-mix(in srgb, var(--accent) 45%, var(--panel)); }
.scale__z3 { background:color-mix(in srgb, var(--muted) 30%, var(--panel)); }
.scale__tick { position:absolute; top:0; transform:translateX(-50%); font-size:12px; color:var(--muted); white-space:nowrap; }
.scale__tick::after { content:''; position:absolute; left:50%; top:16px; width:2px; height:16px; background:var(--ink); }
.scale__marker { position:absolute; top:12px; width:24px; height:24px; margin-left:-12px; border-radius:50%; background:var(--panel); border:3px solid var(--s2); box-shadow:0 2px 6px rgb(0 0 0 / .2); transition:left .15s; }
.scale__labels { display:flex; justify-content:space-between; font-size:12px; color:var(--muted); direction:ltr; }
.explorer { display:grid; gap:16px; grid-template-columns:repeat(auto-fit, minmax(min(100%, 260px), 1fr)); align-items:center; }
.explorer label { display:block; font-size:14px; font-weight:600; }
.explorer input[type=range] { width:100%; accent-color:var(--accent); }
.explorer output { font:700 22px ui-monospace,Consolas,monospace; }
.verdict { font-weight:700; }

/* Cost tables */
.ctable td { text-align:center; font-variant-numeric:tabular-nums; }
.ctable td.k0 { background:color-mix(in srgb, var(--accent) 28%, var(--panel)); font-weight:700; }
.ctable td.k1 { background:color-mix(in srgb, var(--accent) 16%, var(--panel)); }
.ctable td.k2 { background:color-mix(in srgb, var(--accent) 8%, var(--panel)); }
.ctable td.kx { color:var(--muted); }
.ctable th.fa { font-size:18px; text-align:center; }

/* Cascade */
.cascade { list-style:none; margin:20px 0 0; padding:0; position:relative; counter-reset:step; }
.cascade::before { content:''; position:absolute; inset-block:20px 20px; inset-inline-start:19px; width:2px; background:linear-gradient(var(--accent), color-mix(in srgb, var(--accent) 15%, var(--line))); }
.cascade > li { position:relative; padding-inline-start:54px; margin-bottom:10px; counter-increment:step; }
.cascade > li::before { content:counter(step); position:absolute; inset-inline-start:0; top:8px; width:40px; height:40px; border-radius:50%; display:grid; place-items:center;
  background:var(--panel); border:2px solid var(--accent); color:var(--accent); font-weight:700; z-index:1; }
.cascade details { border:1px solid var(--line); border-radius:14px; background:var(--panel); box-shadow:var(--card-shadow); }
.cascade summary { cursor:pointer; padding:14px 18px; font-weight:650; list-style:none; display:flex; align-items:center; gap:10px; }
.cascade summary::-webkit-details-marker { display:none; }
.cascade summary::after { content:'+'; margin-inline-start:auto; color:var(--muted); font-size:20px; line-height:1; transition:transform .2s; }
.cascade details[open] summary::after { transform:rotate(45deg); }
.cascade .body { padding:0 18px 16px; }
.cascade .body p { margin:0; }

/* Charts: horizontal grouped bars */
.viz { margin:18px 0 0; padding:20px 22px; background:var(--panel); border:1px solid var(--line); border-radius:var(--radius); box-shadow:var(--card-shadow); }
.viz__head { display:flex; flex-wrap:wrap; align-items:center; gap:10px 16px; margin-bottom:14px; }
.viz__title { font-weight:650; font-size:16px; margin:0; flex:1 1 260px; }
.viz__tools { display:flex; flex-wrap:wrap; gap:8px; }
.legend { display:flex; flex-wrap:wrap; gap:4px 16px; margin:0 0 12px; padding:0; list-style:none; font-size:13px; color:var(--muted); }
.legend li::before { content:''; display:inline-block; width:10px; height:10px; border-radius:3px; margin-inline-end:6px; background:var(--c); vertical-align:0; }
.hb { --label:minmax(110px, 26%); }
.hb__row { display:grid; grid-template-columns:var(--label) minmax(0, 1fr); gap:12px; align-items:center; padding-block:5px; }
.hb__row + .hb__row { border-top:1px solid color-mix(in srgb, var(--line) 45%, transparent); }
.hb__label { font-size:13.5px; color:var(--ink); }
.hb__label small { display:block; color:var(--muted); font-size:12px; }
.hb__track { position:relative; display:grid; gap:2px; padding-block:2px; }
.hb__grid { position:absolute; inset-block:-6px; width:1px; background:var(--grid); }
.hb__bar { position:relative; height:12px; width:var(--w); min-width:2px; background:var(--c); border-start-end-radius:4px; border-end-end-radius:4px; transition:width .5s cubic-bezier(.2,.8,.2,1), filter .15s; }
.hb__bar:hover { filter:brightness(1.12); }
.hb__bar.is-null { background:transparent; border:1px dashed var(--line); min-width:0; width:0; }
.hb__val { position:absolute; inset-inline-start:calc(100% + 6px); top:50%; transform:translateY(-50%); font-size:12px; font-weight:600; color:var(--ink); white-space:nowrap; font-variant-numeric:tabular-nums; }
.hb__range { position:absolute; top:50%; height:2px; background:var(--ink); opacity:.55; }
.hb__range::before, .hb__range::after { content:''; position:absolute; top:-4px; width:2px; height:10px; background:var(--ink); }
.hb__range::before { inset-inline-start:0; } .hb__range::after { inset-inline-end:0; }
.hb__axis { display:grid; grid-template-columns:var(--label) minmax(0, 1fr); gap:12px; margin-top:6px; }
.hb__ticks { position:relative; height:18px; font-size:11.5px; color:var(--muted); }
.hb__ticks span { position:absolute; transform:translateX(-50%); white-space:nowrap; font-variant-numeric:tabular-nums; }
[dir='rtl'] .hb__ticks span { transform:translateX(50%); }
.viz__note { color:var(--muted); font-size:12.5px; margin:10px 0 0; }
.c1 { --c:var(--s1); } .c2 { --c:var(--s2); } .c3 { --c:var(--s3); } .c4 { --c:#9464d2; } .c5 { --c:#cc4074; }
.js .viz:not(.is-table) .viz__table { display:none; }
.js .viz.is-table .viz__chart { display:none; }
.js [data-variant][hidden] { display:none; }
.tip { position:fixed; z-index:50; pointer-events:none; padding:8px 12px; border-radius:10px; background:var(--ink); color:var(--bg); font-size:13px; line-height:1.4;
  box-shadow:0 8px 24px rgb(0 0 0 / .25); max-width:280px; opacity:0; transform:translateY(4px); transition:opacity .12s, transform .12s; }
.tip.is-on { opacity:1; transform:none; }
.tip b { font-weight:700; }

/* Stacked composition bar */
.stack { display:flex; height:14px; border-radius:4px; overflow:hidden; gap:2px; background:transparent; }
.stack span { display:block; height:100%; background:var(--c); }

/* Store cards */
.stores { display:grid; gap:14px; grid-template-columns:repeat(auto-fit, minmax(min(100%, 280px), 1fr)); margin:28px 0 0; padding:0; list-style:none; }
.store { display:flex; flex-direction:column; gap:12px; position:relative; overflow:hidden; }
.store__top { display:flex; align-items:center; gap:14px; }
.store__icon { width:48px; height:48px; flex:none; }
.store h2 { font-size:20px; margin:0; }
.store p { margin:0; color:var(--muted); font-size:14px; flex:1; }
.store .btn { align-self:flex-start; }
.steps-list { counter-reset:s; list-style:none; padding:0; margin:14px 0 0; display:grid; gap:12px; }
.steps-list > li { counter-increment:s; position:relative; padding-inline-start:48px; min-height:36px; }
.steps-list > li::before { content:counter(s); position:absolute; inset-inline-start:0; top:0; width:34px; height:34px; border-radius:12px; display:grid; place-items:center;
  background:linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 60%, var(--s1))); color:var(--accent-ink); font-weight:700; }
.steps-list h3 { margin:0 0 2px; font-size:16px; }
.steps-list p { margin:0; color:color-mix(in srgb, var(--ink) 84%, var(--muted)); }
kbd { font:600 12.5px ui-monospace,Consolas,monospace; padding:2px 7px; border-radius:6px; border:1px solid var(--line); border-bottom-width:2px; background:var(--panel); white-space:nowrap; }
.demo { display:grid; grid-template-columns:1fr auto 1fr; gap:14px; align-items:center; margin-top:22px; }
.demo__box { padding:16px 18px; border-radius:14px; border:1px solid var(--line); background:var(--panel); min-height:62px; box-shadow:var(--card-shadow); }
.demo__box small { display:block; color:var(--muted); font-size:12px; margin-bottom:4px; }
.demo__in { font:15px ui-monospace,Consolas,monospace; direction:ltr; text-align:left; }
.demo__out { font-family:var(--fa-font); font-size:20px; direction:rtl; text-align:right; }
.demo__key { text-align:center; color:var(--muted); font-size:13px; }
@media (max-width:640px) { .demo { grid-template-columns:1fr; } }
.faq-list details { border-bottom:1px solid var(--line); padding:12px 0; }
.faq-list summary { cursor:pointer; font-weight:600; }
.faq-list p { margin:8px 0 0; color:color-mix(in srgb, var(--ink) 84%, var(--muted)); }
.ladder { list-style:none; margin:14px 0 0; padding:0; display:grid; gap:6px; counter-reset:l; }
.ladder li { counter-increment:l; display:flex; gap:12px; align-items:center; padding:10px 14px; border-radius:12px; border:1px solid var(--line);
  background:color-mix(in srgb, var(--accent) calc(var(--k) * 1%), var(--panel)); }
.ladder li::before { content:counter(l); font-weight:700; color:var(--accent); min-width:18px; }
pre.cmd { direction:ltr; text-align:left; overflow-x:auto; padding:14px 16px; border-radius:12px; background:color-mix(in srgb, var(--ink) 92%, var(--bg)); color:var(--bg); font:13.5px/1.7 ui-monospace,Consolas,monospace; }

/* Teaser cards on the landing pages */
.more-cards { display:grid; gap:14px; grid-template-columns:repeat(auto-fit, minmax(min(100%, 260px), 1fr)); list-style:none; padding:0; margin:16px 0 0; }
.more-cards a { display:block; height:100%; padding:18px 20px; border-radius:16px; border:1px solid var(--line); background:var(--panel); text-decoration:none; color:var(--ink); transition:transform .15s, border-color .15s; }
.more-cards a:hover { transform:translateY(-2px); border-color:var(--accent); }
.more-cards h3 { margin:0 0 6px; font-size:16.5px; color:var(--accent); }
.more-cards p { margin:0; font-size:14.5px; color:var(--muted); }

/* Footer */
.ifoot { border-top:1px solid var(--line); padding-block:22px 34px; color:var(--muted); font-size:14px; }
.ifoot__cards { margin-bottom:22px; }
.ifoot p { margin:10px 0 0; }

@media (prefers-reduced-motion: reduce) { .info *, .info *::before, .info *::after { transition:none!important; animation:none!important; } }
@media print { .ihead, .itoc, .viz__tools, .pipe__bar { display:none!important; } .js .viz .viz__table { display:block!important; } }
`;
