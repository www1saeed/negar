// Load the renderer and benchmark in one module graph with the application's
// model selection. Vite's config loader itself uses the model-free fallback.
export { renderPages, renderLangPage, renderRootPage, renderSitemap, renderRobots, renderLlms } from '../src/site/render';
export { renderInfoPage } from '../src/site/info/render';
export { loadBenchData } from './bench-data';
export { hasOfflineLM } from '../src/engine/ngram';
