// Validates public/news.js against the AINomics editorial rules.
// Run: npm run check   (Vercel also runs it as the build step, so a bad file blocks the deploy)
const path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'public', 'news.js'));
const N = window.NEWS;
const TOPICS = ['fed','productivity','chips','governance','retail','jobs','global','markets','debt','energy','inflation','risk','spending'];
const errs = [], warns = [], slugs = new Set();
if (!Array.isArray(N) || !N.length) errs.push('window.NEWS must be a non-empty array');
let prev = '9999-99-99';
for (const w of N || []) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(w.week)) errs.push(`bad week date ${w.week}`);
  if (new Date(w.week + 'T12:00:00Z').getUTCDay() !== 1) errs.push(`${w.week} is not a Monday`);
  if (w.week >= prev) errs.push(`weeks out of order at ${w.week} (newest must be first)`);
  prev = w.week;
  if (!w.label || !w.label.startsWith('Week of ')) errs.push(`${w.week}: label must start with "Week of "`);
  if (!w.stories || w.stories.length < 3 || w.stories.length > 4) errs.push(`${w.week}: needs 3 or 4 stories`);
  for (const s of w.stories || []) {
    const id = `${w.week}/${s.slug}`;
    if (!/^news-[a-z0-9-]+$/.test(s.slug || '')) errs.push(`${id}: slug must look like news-kebab-case`);
    if (slugs.has(s.slug)) errs.push(`${id}: duplicate slug`); slugs.add(s.slug);
    if (!TOPICS.includes(s.topic)) errs.push(`${id}: topic "${s.topic}" not in ${TOPICS.join(', ')}`);
    for (const k of ['section','title','dek','body']) if (!s[k]) errs.push(`${id}: missing ${k}`);
    if (!Array.isArray(s.sources) || s.sources.length < 2) errs.push(`${id}: needs at least 2 sources`);
    const text = (s.title||'') + (s.dek||'') + (s.body||'');
    if (/[\u2013\u2014]/.test(text)) errs.push(`${id}: contains an em or en dash`);
    const words = (s.body||'').replace(/<[^>]+>/g,' ').split(/\s+/).filter(Boolean).length;
    if (words > 1000) errs.push(`${id}: ${words} words (max 1000)`);
    if (words < 350) warns.push(`${id}: only ${words} words (target 350 to 650)`);
    if ((s.title||'').length > 70) warns.push(`${id}: title is ${s.title.length} chars (aim under 70)`);
    if (!/<h3>Our take<\/h3>/.test(s.body||'')) warns.push(`${id}: no "Our take" section`);
    const bad = (s.body||'').match(/<(?!\/?(p|h3|b|i|ul|li)>)[^>]+>/g);
    if (bad) errs.push(`${id}: disallowed tags ${[...new Set(bad)].join(' ')}`);
  }
}
warns.forEach(w => console.warn('WARN ', w));
if (errs.length) { errs.forEach(e => console.error('ERROR', e)); process.exit(1); }
console.log(`news.js OK: ${N.length} weeks, ${slugs.size} stories, latest ${N[0].week}`);
