#!/usr/bin/env node
import {localeCodes,localePath,htmlLanguage,routeLocale} from '../shared/locale.mjs';
import {renderLlms} from '../shared/llms.mjs';
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import { publicPages } from '../shared/page-manifest.mjs';
import {catalogSummary} from '../shared/sudoku/catalog.mjs';
import { publicRelease, publicReleaseData, readPublicRelease, htmlJson } from '../shared/public-release.mjs';
import { pageSchema } from '../shared/seo.mjs';
import {pageSearchImage} from '../shared/search-images.mjs';
import { siteIdentity, pageDocumentTitle } from '../shared/site-identity.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist', 'client');
// A newly published bank gets a fresh offline shell and discards obsolete build
// assets, without ever caching account/API responses.
const sudokuSw=await readFile(path.join(root,'public/en/sudoku/sw.js'),'utf8');
const buildAssets=(await readdir(path.join(out,'assets'))).filter(file=>/\.(?:js|css)$/.test(file)).map(file=>'/assets/'+file);
const assetRevision=buildAssets.join('|').split('').reduce((hash,char)=>Math.imul(hash^char.charCodeAt(0),16777619)>>>0,2166136261).toString(16);
const offlineShell=(locale)=>{let source=sudokuSw.replaceAll('/en/','/'+locale+'/').replaceAll('\\/en\\/','\\/'+locale+'\\/');if(locale==='zh')source=source.replaceAll('paw-sudoku-shell-','paw-sudoku-zh-shell-');return source.replace('const BUILD_ASSETS=[];', 'const BUILD_ASSETS='+JSON.stringify([...buildAssets,...(locale==='zh'?['/locales/zh.json']:[])])+';').replace(/const CACHE='([^']+)'/,(_,cache)=>`const CACHE='${cache}-${catalogSummary.version}-${assetRevision}'`);};
await writeFile(path.join(out,'en/sudoku/sw.js'),offlineShell('en'));
const origin = process.env.SITE_ORIGIN || 'https://paperadventure.app';
if (!/^https:\/\/[^/]+$/.test(origin)) throw new Error('SITE_ORIGIN must be an HTTPS origin without a path');

// Public catalogue and content pages are indexable on the canonical domain.
// Private, transactional and unfinished legal-review routes retain noindex.
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
// App is imported after the locale dictionary. Its CSS must still block the
// first paint of pre-rendered content, rather than arriving after that fetch.
const manifest = JSON.parse(await readFile(path.join(out, '.vite/manifest.json'), 'utf8'));
const initialCss = new Set(), seenChunks = new Set();
function collectStyles(key) {
  if (seenChunks.has(key)) return;
  const chunk = manifest[key];
  assert.ok(chunk, `Missing initial asset manifest entry: ${key}`);
  seenChunks.add(key);
  for (const css of chunk.css || []) {
    assert.match(css, /^assets\/[A-Za-z0-9_.-]+\.css$/);
    initialCss.add('/' + css);
  }
  for (const dependency of [...(chunk.imports || []), ...(chunk.dynamicImports || [])]) collectStyles(dependency);
}
collectStyles('index.html');
let template = await readFile(path.join(out, 'index.html'), 'utf8');
const linkedCss = new Set([...template.matchAll(/<link\b[^>]*>/g)].filter(([tag]) => /\brel="stylesheet"/.test(tag)).map(([tag]) => tag.match(/\bhref="([^"]+)"/)?.[1]));
const missingStyles = [...initialCss].filter(href => !linkedCss.has(href));
template = template.replace('</head>', missingStyles.map(href => `    <link rel="stylesheet" crossorigin href="${escape(href)}" />`).join('\n') + '\n  </head>');
await writeFile(path.join(out, 'index.html'), template);
// Cloudflare canonicalizes requests for /index.html to /. Keep an identical
// non-HTML asset for dynamic client routes so an asset-binding fallback does
// not redirect the browser away from the original order URL.
await writeFile(path.join(out, 'app-shell.txt'), template);
await mkdir(path.join(out,'zh/sudoku'),{recursive:true});
await writeFile(path.join(out,'zh/sudoku/sw.js'),offlineShell('zh').replace("if(/^\\/assets","if(u.pathname==='/locales/zh.json'||/^\\/assets").replace('cache.match(req)','cache.match(u.pathname)'));
const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
globalThis.localStorage = { getItem: () => null };

async function publicJson(endpoint) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(origin + endpoint, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`Public release endpoint returned ${response.status}`);
      return await response.json();
    } catch (error) { if (attempt === 2) throw error; }
  }
}

try {
  // Fetch public availability once, before rendering any page. A failed build
  // leaves the previous deployment intact rather than publishing guessed stock.
  const [health, catalog] = await Promise.all([publicJson('/api/v1/health'), publicJson('/api/v1/catalog')]);
  const release = publicRelease(health, catalog);
  const { App,prepareFamilyReading,prepareReading } = await server.ssrLoadModule('/src/App.jsx');
  const markupByPath = new Map();
  for (const record of publicPages) {
    await Promise.all([prepareFamilyReading(record.path), prepareReading(record.path)]);
    assert.ok(!record.indexable||record.seoTranslationComplete,`Missing reviewed SEO translation: ${record.path}`);
    globalThis.window = { location: { pathname: record.path, search: '', origin } };
    const initialPublicRelease = record.indexable ? release : null;
    const markup = renderToString(React.createElement(App, { initialPublicRelease }));
    markupByPath.set(record.path, markup);
    const url = `${origin}${record.path}`;
    const picture=pageSearchImage(record,origin);
    const tags = [
      `<title>${escape(pageDocumentTitle(record))}</title>`,
      `<meta name="description" content="${escape(record.description)}" />`,
      `<meta name="robots" content="${record.indexable?'max-image-preview:large':'noindex'}" />`,
      `<link rel="canonical" href="${escape(url)}" />`,
      ...(record.indexable?[...localeCodes.map(code=>`<link rel="alternate" hreflang="${htmlLanguage(code)}" href="${origin}${localePath(record.path,code)}" />`),`<link rel="alternate" hreflang="x-default" href="${origin}${localePath(record.path,'en')}" />`]:[]),
      '<meta property="og:type" content="website" />',
      `<meta property="og:site_name" content="${siteIdentity.name}" />`,
      `<meta property="og:title" content="${escape(pageDocumentTitle(record))}" />`,
      `<meta property="og:description" content="${escape(record.description)}" />`,
      `<meta property="og:url" content="${escape(url)}" />`,
      `<meta property="og:image" content="${picture.url}" />`,
      `<meta property="og:image:width" content="${picture.width}" />`,
      `<meta property="og:image:height" content="${picture.height}" />`,
      '<meta name="twitter:card" content="summary_large_image" />',
      `<meta name="twitter:title" content="${escape(pageDocumentTitle(record))}" />`,
      `<meta name="twitter:description" content="${escape(record.description)}" />`,
      `<meta name="twitter:image" content="${picture.url}" />`,
      `<script type="application/ld+json">${htmlJson(pageSchema(record, initialPublicRelease, origin))}</script>`,
    ].join('\n    ');
    const html = template.replace('<html lang="en">',`<html lang="${htmlLanguage(record.locale)}">`)
      .replace(/\s*<title>[^<]*<\/title>/, '')
      .replace(/\s*<meta name="description"[^>]*>/, '')
      .replace(/\s*<meta name="robots"[^>]*>/, '')
      .replace('</head>', `    ${tags}\n  </head>`)
      .replace('<div id="root" data-clarity-mask="true"></div>', `<div id="root" data-clarity-mask="true">${markup}</div>${initialPublicRelease ? `<script type="application/json" id="public-release-data">${htmlJson(publicReleaseData(initialPublicRelease))}</script>` : ''}`);
    if (!html.includes(markup)) throw new Error(`Failed to render ${record.path}`);
    const target = path.join(out, record.path.slice(1), 'index.html');
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, html);
  }
  // Check the same component instance used for pre-rendering. Starting a second
  // Vite SSR server in a later test can cancel an in-flight esbuild transform.
  const renderPreview = (pathname, search, draft) => {
    globalThis.window = { location: { pathname, search, origin } };
    globalThis.localStorage = { getItem: key => key === 'paw-draft' ? draft : null };
    return renderToString(React.createElement(App, { initialPublicRelease: publicPages.find(page => page.path === pathname)?.indexable ? release : null }));
  };
  const savedDraft = JSON.stringify({ theme: 'space', setting: 'home', players: '5', age: '8–10', direction: 'mission' });
  for (const [pathname, search] of [
    ['/en/create/', '?theme=dinosaur&setting=classroom'],
    ['/en/checkout/demo/', '?kind=ready&theme=celebration&setting=home'],
    ['/en/checkout/demo/', '?kind=ready&theme=space&setting=classroom'],
    ['/en/my-adventures/', ''],
    ['/en/my-adventures/', '?support=refund'],
    ['/en/my-adventures/', '?view=orders'],
    ['/en/account/billing/', '?order=53000000-0000-4000-8000-000000000001'],
  ]) {
    assert.equal(renderPreview(pathname, search, savedDraft), markupByPath.get(pathname), pathname);
  }
  const unknown = renderPreview('/en/does-not-exist/', '', null);
  assert.match(unknown, /That page isn&#x27;t here\./);
  assert.doesNotMatch(unknown, /Privacy Notice/);
  assert.match(renderPreview('/en/create/unexpected/', '', null), /That page isn&#x27;t here\./);
  const privateOrder = renderPreview('/en/orders/00000000-0000-0000-0000-000000000000/', '', null);
  assert.match(privateOrder, /Checking your order/);
  assert.doesNotMatch(privateOrder, /Your adventure, from checkout to play/);
  assert.match(renderPreview('/en/orders/demo/', '', null), /Your adventure, from checkout to play/);
  console.log('Verified query and saved-draft hydration against the pre-rendered pages');
  // Availability is a checkout fact, not a side effect of having a public bootstrap.
  // The first HTML must never label a healthy creator unavailable before hydration.
  globalThis.window = { location: { pathname: '/en/create/', search: '', origin } };
  const creatorRelease = structuredClone(release);
  creatorRelease.runtime.checkout = true;
  creatorRelease.catalog.offers = creatorRelease.catalog.offers.map(offer => ({ ...offer, saleEnabled: true }));
  const creatorHtml = value => renderToString(React.createElement(App, { initialPublicRelease: value }));
  const enabledCreator = creatorHtml(creatorRelease);
  assert.doesNotMatch(enabledCreator, /creator is temporarily unavailable|Custom checkout is currently unavailable/);
  assert.match(enabledCreator, /Free format example/);
  const disabledCreator = creatorHtml({ ...creatorRelease, runtime: { ...creatorRelease.runtime, checkout: false, checkoutMode: 'disabled' } });
  assert.match(disabledCreator, /Custom checkout is currently unavailable/);
  assert.doesNotMatch(disabledCreator, /class="custom-create-prices"/);
  const unknownCreator = creatorHtml(null);
  assert.doesNotMatch(unknownCreator, /creator is temporarily unavailable|Custom checkout is currently unavailable|class="custom-create-prices"/);
  assert.match(unknownCreator, /interactive creator/);
  console.log('Verified enabled, disabled and unknown creator availability in initial HTML');
  for (const record of publicPages.filter(page => page.indexable)) {
    globalThis.window = { location: { pathname: record.path, search: '', origin } };
    const restored = readPublicRelease({ getElementById: () => ({ textContent: htmlJson(publicReleaseData(release)) }) });
    assert.equal(renderToString(React.createElement(App, { initialPublicRelease: restored })), markupByPath.get(record.path), `Public bootstrap parity: ${record.path}`);
  }
  console.log('Verified public bootstrap hydration parity on all indexable routes');
  const indexablePages = publicPages.filter(record => record.indexable);
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + indexablePages.map(record => `  <url><loc>${escape(origin + record.path)}</loc>${record.path.endsWith("/occasions/halloween/")?"<lastmod>2026-11-26</lastmod>":""}${localeCodes.map(code=>`<xhtml:link rel="alternate" hreflang="${htmlLanguage(code)}" href="${escape(origin+localePath(record.path,code))}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${escape(origin+localePath(record.path,'en'))}"/></url>`).join('\n') + '\n</urlset>\n';
  await writeFile(path.join(out, 'sitemap.xml'), sitemap);
  await writeFile(path.join(out, 'llms.txt'), renderLlms({origin}));
  await writeFile(path.join(out, 'robots.txt'), 'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://paperadventure.app/sitemap.xml\n');
  await writeFile(path.join(out, '_headers'), ['/en/account/*', '/en/my-adventures/*', '/en/checkout/*', '/en/orders/*', '/en/help/recover/*', '/en/terms/*', '/en/cookies/*', '/en/refunds/*'].flatMap(route=>localeCodes.map(code=>localePath(route,code))).map(route => route + '\n  X-Robots-Tag: noindex\n').join('\n'));
  console.log(`Generated ${publicPages.length} pre-rendered pages and ${indexablePages.length} sitemap URLs for ${origin}`);
} finally {
  delete globalThis.window;
  delete globalThis.localStorage;
  await server.close();
}

