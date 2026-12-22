#!/usr/bin/env node
/*
 * Fetch content from the AINomics headless WordPress backend and write
 * public/news.js, public/articles.js and public/tools.js in the exact
 * shape the existing front end expects (window.NEWS / window.ARTICLES /
 * window.TOOLS). After this runs, the rest of the build (prerender,
 * validate-news) proceeds as before.
 *
 * Config:
 *   AINOMICS_WP_URL   WordPress base URL, no trailing slash
 *                     e.g. https://cms.ainomics.com
 *   AINOMICS_SKIP_WP  If set to "1", this script is a no-op. Useful when
 *                     WP isn't available yet or on branch builds that
 *                     should ship whatever news.js is in the repo.
 */

const fs = require('fs');
const path = require('path');

const WP = (process.env.AINOMICS_WP_URL || 'http://127.0.0.1:8088').replace(/\/+$/, '');
const SKIP = process.env.AINOMICS_SKIP_WP === '1';
const OUT = path.join(__dirname, '..', 'public');

if (SKIP) {
  console.log('[fetch-wp] AINOMICS_SKIP_WP=1, leaving existing data files as-is.');
  process.exit(0);
}

async function getJSON(url) {
  const res = await fetch(url, {
    headers: { 'Accept': 'application/json', 'User-Agent': 'AINomics-Build/1.0' }
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

async function getAll(restBase) {
  const out = [];
  let page = 1;
  while (true) {
    // WP exposes taxonomy term IDs under the taxonomy's rest_base (dashed, plural).
    const url = `${WP}/wp-json/wp/v2/${restBase}?per_page=100&page=${page}&orderby=date&order=desc&_fields=id,slug,title,content,excerpt,date,menu_order,meta,news-sections,news-topics`;
    let batch;
    try {
      batch = await getJSON(url);
    } catch (e) {
      // WP returns 400 "rest_post_invalid_page_number" past the last page
      if (/HTTP 400/.test(e.message) && page > 1) break;
      throw e;
    }
    if (!Array.isArray(batch) || batch.length === 0) break;
    out.push(...batch);
    if (batch.length < 100) break;
    page++;
  }
  return out;
}

async function getTermMap(restBase) {
  const map = {};
  let page = 1;
  while (true) {
    let batch;
    try {
      batch = await getJSON(`${WP}/wp-json/wp/v2/${restBase}?per_page=100&page=${page}`);
    } catch (e) {
      if (/HTTP 400/.test(e.message) && page > 1) break;
      throw e;
    }
    if (!Array.isArray(batch) || batch.length === 0) break;
    for (const t of batch) map[t.id] = t.name;
    if (batch.length < 100) break;
    page++;
  }
  return map;
}

function dekFrom(post, metaKey) {
  const m = (post.meta || {})[metaKey];
  if (m) return m;
  const ex = post.excerpt && post.excerpt.rendered;
  if (!ex) return '';
  return ex.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function fmtWeek(iso) {
  // "Week of December 21, 2026"
  if (!iso) return '';
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00Z' : ''));
  if (isNaN(d)) return '';
  const opts = { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' };
  return 'Week of ' + d.toLocaleDateString('en-US', opts);
}

/* ---------------- NEWS ---------------- */

async function buildNews(sectionMap, topicMap) {
  const posts = await getAll('news');
  // Group by week
  const byWeek = new Map();
  for (const p of posts) {
    const meta = p.meta || {};
    const week = meta.news_week_date || (p.date || '').slice(0, 10);
    const label = meta.news_week_label || fmtWeek(week);
    if (!byWeek.has(week)) byWeek.set(week, { week, label, stories: [] });
    const sections = p['news-sections'] || [];
    const topics = p['news-topics'] || [];
    const sectionId = sections[0] || null;
    const topicId = topics[0] || null;
    byWeek.get(week).stories.push({
      _order: typeof p.menu_order === 'number' ? p.menu_order : 999,
      _id: p.id,
      slug: p.slug,
      topic: topicId ? topicMap[topicId] || '' : '',
      section: sectionId ? sectionMap[sectionId] || '' : '',
      title: (p.title.rendered || '').replace(/&#8217;/g, "'").replace(/&amp;/g, '&'),
      dek: dekFrom(p, 'news_dek'),
      body: (p.content.rendered || '').trim(),
      sources: meta.news_sources || []
    });
  }
  // Sort stories within each week by menu_order (lead first), then ID as tiebreaker
  for (const w of byWeek.values()) {
    w.stories.sort((a, b) => (a._order - b._order) || (a._id - b._id));
    for (const s of w.stories) { delete s._order; delete s._id; }
  }
  // Sort weeks newest first
  const weeks = [...byWeek.values()].sort((a, b) => b.week.localeCompare(a.week));
  return weeks;
}

/* ---------------- ARTICLES ---------------- */

async function buildArticles() {
  const posts = await getAll('articles');
  return posts.map(p => {
    const meta = p.meta || {};
    return {
      slug: p.slug,
      kicker: meta.article_kicker || '',
      title: (p.title.rendered || '').replace(/&amp;/g, '&'),
      dek: dekFrom(p, 'article_dek'),
      date: p.date ? new Date(p.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '',
      read: meta.article_read_time || '',
      stats: meta.article_stats || [],
      body: (p.content.rendered || '').trim()
    };
  });
}

/* ---------------- TOOLS ---------------- */

async function buildTools() {
  const posts = await getAll('tools');
  // Tools are the one case where the FRONT-END keeps the render functions
  // and other code in tools.js. So we don't replace tools.js wholesale.
  // Instead we emit a window.TOOL_META from WP, and tools.js merges it.
  return posts.map(p => {
    const meta = p.meta || {};
    return {
      id: meta.tool_slug || p.slug,
      title: (p.title.rendered || '').replace(/&amp;/g, '&'),
      status: meta.tool_status || '',
      who: meta.tool_who || '',
      dek: meta.tool_dek || dekFrom(p, 'tool_dek'),
      art: meta.tool_art || ''
    };
  });
}

/* ---------------- WRITE ---------------- */

function writeNews(weeks) {
  const banner = `/* Generated by scripts/fetch-wp.js from ${WP} on ${new Date().toISOString()} */\n`;
  const body = 'window.NEWS = ' + JSON.stringify(weeks, null, 2) + ';\n';
  fs.writeFileSync(path.join(OUT, 'news.js'), banner + body);
  return weeks.reduce((n, w) => n + w.stories.length, 0);
}

function writeArticles(articles) {
  const banner = `/* Generated by scripts/fetch-wp.js from ${WP} on ${new Date().toISOString()} */\n`;
  const body = 'window.ARTICLES = ' + JSON.stringify(articles, null, 2) + ';\n';
  fs.writeFileSync(path.join(OUT, 'articles.js'), banner + body);
  return articles.length;
}

function writeToolsMeta(tools) {
  const banner = `/* Generated by scripts/fetch-wp.js from ${WP} on ${new Date().toISOString()}
 * Overlay of tool metadata (title, status, dek, who, art) from WordPress.
 * Merged into window.TOOLS.list at runtime; render functions stay in tools.js. */\n`;
  const body = 'window.TOOL_META = ' + JSON.stringify(tools, null, 2) + ';\n';
  fs.writeFileSync(path.join(OUT, 'tools-meta.js'), banner + body);
  return tools.length;
}

/* ---------------- MAIN ---------------- */

(async () => {
  console.log(`[fetch-wp] Source: ${WP}`);
  try {
    // Confirm the WP REST is reachable up front so an early failure is
    // easy to diagnose.
    const ping = await fetch(`${WP}/wp-json/`).then(r => r.ok ? r.json() : null);
    if (!ping) throw new Error('/wp-json/ not reachable');
    console.log(`[fetch-wp] Connected to WordPress "${ping.name}"`);

    const [sectionMap, topicMap] = await Promise.all([
      getTermMap('news-sections').catch(() => ({})),
      getTermMap('news-topics').catch(() => ({}))
    ]);

    const [weeks, articles, tools] = await Promise.all([
      buildNews(sectionMap, topicMap),
      buildArticles(),
      buildTools()
    ]);

    const newsCount = writeNews(weeks);
    const artCount = writeArticles(articles);
    const toolCount = writeToolsMeta(tools);

    console.log(`[fetch-wp] Wrote news.js (${weeks.length} weeks, ${newsCount} stories), articles.js (${artCount}), tools-meta.js (${toolCount})`);
  } catch (e) {
    console.error(`[fetch-wp] FAILED: ${e.message}`);
    if (process.env.AINOMICS_WP_REQUIRED === '1') {
      process.exit(1);
    } else {
      console.error('[fetch-wp] AINOMICS_WP_REQUIRED!=1, keeping existing data files and continuing build.');
      process.exit(0);
    }
  }
})();
