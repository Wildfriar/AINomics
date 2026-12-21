#!/usr/bin/env node
/*
 * AINomics prerender
 * Reads public/news.js, articles.js and tools.js and writes one static
 * HTML page per news story, article and tool, each with its own canonical
 * URL, meta description, Open Graph/Twitter card and JSON-LD structured
 * data. Also writes public/sitemap.xml listing every URL.
 *
 * Output structure:
 *   public/news/<slug>.html        -> /news/<slug>
 *   public/articles/<slug>.html    -> /articles/<slug>
 *   public/tools/<id>.html         -> /tools/<id>
 *   public/sitemap.xml
 *
 * vercel.json has cleanUrls: true, so the .html is stripped automatically.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', 'public');
const SITE = 'https://ainomics.vercel.app';

function loadWindowFile(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window;
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(s) {
  return String(s == null ? '' : s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(s, n) {
  const t = stripHtml(s);
  if (t.length <= n) return t;
  return t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
}

function isoDate(d) {
  // Accepts "YYYY-MM-DD" or "Month D, YYYY"
  if (!d) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const dt = new Date(d);
  return isNaN(dt) ? '' : dt.toISOString().slice(0, 10);
}

function pretty(d) {
  if (!d) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const dt = new Date(d + 'T00:00:00Z');
    return dt.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
  }
  return d;
}

/* Shared reader-page template */
function page(opts) {
  const {
    title, description, canonicalPath, breadcrumbTrail, publishDate,
    jsonld, bodyHtml, kicker
  } = opts;
  const canonical = SITE + canonicalPath;
  const ogImage = SITE + '/og-default.png';
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbTrail.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: t.name,
      item: t.url ? SITE + t.url : undefined
    }))
  };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} — AINomics</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<link rel="canonical" href="${esc(canonical)}">
<meta name="theme-color" content="#0A0A0A">
<meta name="color-scheme" content="dark">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/favicon.svg">

<meta property="og:type" content="${publishDate ? 'article' : 'website'}">
<meta property="og:site_name" content="AINomics">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="en_US">
${publishDate ? `<meta property="article:published_time" content="${esc(publishDate)}">` : ''}
${publishDate ? `<meta property="article:publisher" content="${SITE}">` : ''}

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,800;0,900;1,700;1,800&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;0,8..60,700;1,8..60,400&family=Red+Hat+Text:wght@400;500;700&family=JetBrains+Mono:wght@500;700&display=swap" rel="stylesheet">

<script type="application/ld+json">${JSON.stringify(jsonld)}</script>
<script type="application/ld+json">${JSON.stringify(breadcrumbLd)}</script>

<style>
:root{color-scheme:dark;--paper:#0A0A0A;--paper-2:#121214;--paper-3:#17171A;--ink:#F2F2F2;--ink-2:#D0D0D0;--mute:#8A8A8A;--rule:#1F1F22;--rule-2:#2A2A2E;--accent:#00FF88;--accent-ink:#0A0A0A;--sell:#FF3B3B;--flag:#FFDD00;--serif:"Source Serif 4",Georgia,serif;--display:"Playfair Display",Georgia,serif;--sans:"Red Hat Text",-apple-system,BlinkMacSystemFont,sans-serif;--mono:"JetBrains Mono","SF Mono",ui-monospace,Menlo,monospace}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--paper);color:var(--ink);font:18px/1.65 var(--serif);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.wrap{max-width:780px;margin:0 auto;padding:0 20px}
.strap{background:var(--accent);color:var(--accent-ink);padding:12px 0;font:700 12px/1 var(--mono);text-transform:uppercase;letter-spacing:.15em}
.strap .wrap{display:flex;justify-content:space-between;align-items:center;max-width:1180px}
.strap a{color:var(--accent-ink);font-weight:700}
.strap em{font-style:normal;margin-left:10px;opacity:.75;font-weight:500}
.mast{border-bottom:1px solid var(--rule);padding:22px 0}
.mast .wrap{max-width:1180px;display:flex;justify-content:space-between;align-items:center;gap:20px}
.wordmark{color:var(--ink);font:italic 900 32px/1 var(--display)}
.wordmark .box{display:inline-block;padding:2px 10px;background:var(--accent);color:var(--accent-ink)}
.nav{color:var(--mute);font:500 13px/1 var(--mono);text-transform:uppercase;letter-spacing:.14em;display:flex;gap:18px;flex-wrap:wrap}
.nav a{color:var(--mute)}
.nav a:hover{color:var(--accent)}
article{padding:48px 0 24px}
.crumbs{font:500 11.5px/1 var(--mono);text-transform:uppercase;letter-spacing:.16em;color:var(--mute);margin-bottom:28px;display:flex;gap:8px;flex-wrap:wrap}
.crumbs a{color:var(--mute)}
.crumbs a:hover{color:var(--accent)}
.crumbs span{opacity:.5}
.eyebrow{color:var(--accent);font:700 12px/1 var(--mono);text-transform:uppercase;letter-spacing:.18em;margin:0 0 18px}
h1.title{font:italic 800 clamp(34px,5vw,56px)/1.08 var(--display);color:var(--ink);margin:0 0 20px;letter-spacing:-.01em}
.dek{font:italic 400 clamp(20px,2.2vw,24px)/1.4 var(--serif);color:var(--ink-2);margin:0 0 28px}
.meta{display:flex;gap:18px;flex-wrap:wrap;color:var(--mute);font:500 13px/1 var(--mono);text-transform:uppercase;letter-spacing:.12em;padding:14px 0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);margin-bottom:36px}
.body{font-size:18px;line-height:1.72;color:var(--ink)}
.body p{margin:0 0 1.2em}
.body h3{font:italic 800 26px/1.2 var(--display);color:var(--ink);margin:1.8em 0 .6em;letter-spacing:-.005em}
.body b,.body strong{color:var(--accent);font-weight:700}
.body ul{padding-left:1.1em;margin:0 0 1.2em}
.body li{margin:0 0 .5em}
.body blockquote{border-left:3px solid var(--accent);padding:4px 0 4px 18px;margin:1.4em 0;color:var(--ink-2);font-style:italic}
.sources{background:var(--paper-2);border:1px solid var(--rule-2);padding:22px 24px;margin:32px 0}
.sources h4{font:700 12px/1 var(--mono);text-transform:uppercase;letter-spacing:.15em;color:var(--accent);margin:0 0 14px}
.sources ol{margin:0;padding-left:1.2em;font:15px/1.5 var(--serif);color:var(--ink-2)}
.sources li{margin:0 0 .5em}
.sources a{color:var(--accent);word-break:break-word}
.back{display:inline-block;margin:36px 0 0;padding:12px 18px;border:1px solid var(--accent);color:var(--accent);font:700 12px/1 var(--mono);text-transform:uppercase;letter-spacing:.12em}
.back:hover{background:var(--accent);color:var(--accent-ink);text-decoration:none}
.related{border-top:1px solid var(--rule);padding:48px 0 24px;margin-top:48px}
.related h3{font:italic 700 22px/1.2 var(--display);color:var(--ink);margin:0 0 20px}
footer{border-top:1px solid var(--rule);margin-top:48px;padding:36px 0;color:var(--mute);font:14px/1.55 var(--serif)}
footer .wrap{max-width:1180px}
footer .fine{opacity:.75;margin-top:14px}
@media(max-width:600px){.nav{display:none}.wrap{padding:0 16px}article{padding:32px 0}}
</style>
</head>
<body>

<div class="strap"><div class="wrap">
<a href="/">AINomics &middot; Weekly edition<em>The Science of Financial and Economic Intelligence</em></a>
<a href="/#join">Subscribe</a>
</div></div>

<header class="mast"><div class="wrap">
<a class="wordmark" href="/" aria-label="AINomics home"><span class="box"><b>AI</b>Nomics</span></a>
<nav class="nav" aria-label="Main">
<a href="/#news">News</a>
<a href="/#tools">Tools</a>
<a href="/#discipline">Discipline</a>
<a href="/#research">Research</a>
<a href="/#about">About</a>
</nav>
</div></header>

<main>
<article><div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb">
${breadcrumbTrail.map((t, i) => (
  i === breadcrumbTrail.length - 1
    ? `<span aria-current="page">${esc(t.name)}</span>`
    : `<a href="${esc(t.url)}">${esc(t.name)}</a> <span>&rsaquo;</span>`
)).join(' ')}
</nav>
${kicker ? `<p class="eyebrow">${esc(kicker)}</p>` : ''}
<h1 class="title">${esc(title)}</h1>
<p class="dek">${esc(description)}</p>
${bodyHtml}
<a class="back" href="/">&larr; Back to AINomics</a>
</div></article>
</main>

<footer><div class="wrap">
<div><b>AINomics</b> &middot; The Science of Financial and Economic Intelligence.</div>
<div class="fine">&copy; 2026 AINomics. Content is for educational and research purposes only and is not investment, legal or tax advice.</div>
</div></footer>

</body>
</html>
`;
}

function newsPage(story, weekLabel, weekISO) {
  const title = story.title;
  const desc = story.dek || truncate(story.body, 155);
  const kicker = story.section ? `${story.section} · ${weekLabel}` : weekLabel;
  const sources = (story.sources || []).map(([label, url]) =>
    `<li><a href="${esc(url)}" rel="noopener nofollow" target="_blank">${esc(label)}</a></li>`
  ).join('');
  const sourcesBlock = sources
    ? `<aside class="sources"><h4>Sources</h4><ol>${sources}</ol></aside>`
    : '';
  const metaRow = `<div class="meta">
<span>${esc(weekLabel)}</span>
${story.section ? `<span>Section: ${esc(story.section)}</span>` : ''}
<span>Published ${esc(pretty(weekISO))}</span>
</div>`;
  const body = `${metaRow}<div class="body">${story.body}</div>${sourcesBlock}`;
  const canonicalPath = '/news/' + story.slug;
  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description: desc,
    datePublished: weekISO,
    dateModified: weekISO,
    author: { '@type': 'Organization', name: 'AINomics', url: SITE },
    publisher: {
      '@type': 'Organization',
      name: 'AINomics',
      logo: { '@type': 'ImageObject', url: SITE + '/favicon.svg' }
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': SITE + canonicalPath },
    articleSection: story.section || 'AINomics in the News',
    image: SITE + '/og-default.png',
    inLanguage: 'en-US'
  };
  const trail = [
    { name: 'AINomics', url: '/' },
    { name: 'News', url: '/#news' },
    { name: title }
  ];
  return page({
    title, description: desc, canonicalPath,
    breadcrumbTrail: trail, publishDate: weekISO,
    jsonld, bodyHtml: body, kicker
  });
}

function articlePage(a) {
  const title = a.title;
  const desc = a.dek || truncate(a.body, 155);
  const canonicalPath = '/articles/' + a.slug;
  const iso = isoDate(a.date);
  const statsBlock = a.stats && a.stats.length ? `<section class="body" style="display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin:0 0 32px">${a.stats.map(([v, l]) => `<div style="padding:18px;border:1px solid #2A2A2E;background:#121214"><b style="display:block;font:italic 800 28px/1.1 var(--display);color:#00FF88;margin:0 0 6px">${esc(v)}</b><span style="font:italic 14.5px/1.4 var(--serif);color:#D0D0D0">${esc(l)}</span></div>`).join('')}</section>` : '';
  const metaRow = `<div class="meta">
${iso ? `<span>Published <time datetime="${esc(iso)}">${esc(pretty(iso))}</time></span>` : ''}
${a.read ? `<span>${esc(a.read)}</span>` : ''}
${a.kicker ? `<span>${esc(a.kicker)}</span>` : ''}
</div>`;
  const body = `${metaRow}${statsBlock}<div class="body">${a.body}</div>`;
  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description: desc,
    datePublished: iso || undefined,
    dateModified: iso || undefined,
    author: { '@type': 'Organization', name: 'AINomics', url: SITE },
    publisher: {
      '@type': 'Organization',
      name: 'AINomics',
      logo: { '@type': 'ImageObject', url: SITE + '/favicon.svg' }
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': SITE + canonicalPath },
    image: SITE + '/og-default.png',
    inLanguage: 'en-US'
  };
  const trail = [
    { name: 'AINomics', url: '/' },
    { name: 'Research', url: '/#research' },
    { name: title }
  ];
  return page({
    title, description: desc, canonicalPath,
    breadcrumbTrail: trail, publishDate: iso || undefined,
    jsonld, bodyHtml: body, kicker: a.kicker
  });
}

function toolPage(t) {
  const title = t.title;
  const desc = t.dek || t.title;
  const canonicalPath = '/tools/' + t.id;
  const metaRow = `<div class="meta">
<span>Status: ${esc(t.status)}</span>
${t.who ? `<span>For: ${esc(t.who)}</span>` : ''}
</div>`;
  const body = `${metaRow}<div class="body">
<p>${esc(desc)}</p>
<p><a class="back" href="/#tool-${esc(t.id)}">Open the tool &rarr;</a></p>
<p style="font:italic 15px/1.5 var(--serif);color:var(--mute);margin-top:30px">This page describes a calculator or tool published on AINomics. The tool itself runs on the main site; open it with the link above. All AINomics tools are free, run entirely in your browser, and store nothing.</p>
</div>`;
  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: title,
    description: desc,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    url: SITE + canonicalPath,
    publisher: { '@type': 'Organization', name: 'AINomics', url: SITE },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    inLanguage: 'en-US'
  };
  const trail = [
    { name: 'AINomics', url: '/' },
    { name: 'Tools', url: '/#tools' },
    { name: title }
  ];
  return page({
    title, description: desc, canonicalPath,
    breadcrumbTrail: trail,
    jsonld, bodyHtml: body, kicker: 'Calculators & Tools · ' + t.status
  });
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function writeFile(rel, content) {
  const p = path.join(ROOT, rel);
  ensureDir(path.dirname(p));
  fs.writeFileSync(p, content);
  return rel;
}

/* ---------- main ---------- */
console.log('Prerender starting from', ROOT);

const newsWin = loadWindowFile('news.js');
const articlesWin = loadWindowFile('articles.js');
const toolsWin = loadWindowFile('tools.js');

const weeks = newsWin.NEWS || [];
const stories = [];
for (const w of weeks) {
  for (const s of (w.stories || [])) {
    stories.push({ story: s, label: w.label, iso: w.week });
  }
}
const articles = articlesWin.ARTICLES || [];
const tools = (toolsWin.TOOLS && toolsWin.TOOLS.list) ? toolsWin.TOOLS.list : [];

const urls = [{ loc: '/', changefreq: 'weekly', priority: '1.0' }];
let wrote = 0;

for (const { story, label, iso } of stories) {
  const rel = `news/${story.slug}.html`;
  writeFile(rel, newsPage(story, label, iso));
  urls.push({ loc: '/news/' + story.slug, lastmod: iso, changefreq: 'monthly', priority: '0.8' });
  wrote++;
}

for (const a of articles) {
  const rel = `articles/${a.slug}.html`;
  writeFile(rel, articlePage(a));
  urls.push({ loc: '/articles/' + a.slug, lastmod: isoDate(a.date), changefreq: 'yearly', priority: '0.8' });
  wrote++;
}

for (const t of tools) {
  const rel = `tools/${t.id}.html`;
  writeFile(rel, toolPage(t));
  urls.push({ loc: '/tools/' + t.id, changefreq: 'monthly', priority: '0.6' });
  wrote++;
}

/* sitemap */
const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>
    <loc>${SITE}${u.loc}</loc>
    <lastmod>${u.lastmod || today}</lastmod>
    <changefreq>${u.changefreq || 'monthly'}</changefreq>
    <priority>${u.priority || '0.5'}</priority>
  </url>`).join('\n')}
</urlset>
`;
writeFile('sitemap.xml', sitemap);

console.log(`Prerender OK: ${wrote} pages + sitemap (${urls.length} urls)`);
console.log(`  news=${stories.length}  articles=${articles.length}  tools=${tools.length}`);
