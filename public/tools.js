window.TOOLS = (() => {
const usd = n => isFinite(n) ? (n < 0 ? '-$' : '$') + Math.round(Math.abs(n)).toLocaleString('en-US') : 'N/A';
const num = n => Math.round(n).toLocaleString('en-US');
const pct = n => isFinite(n) ? Math.round(n).toLocaleString('en-US') + '%' : 'N/A';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const copy = (btn, text) => {
  btn.addEventListener('click', () => {
    const done = ok => { const t = btn.textContent; btn.textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => btn.textContent = t, 1600); };
    try { navigator.clipboard.writeText(text()).then(() => done(true), () => done(false)); } catch (e) { done(false); }
  });
};
const field = (id, label, val, min, max, step, unit, help) => `<label class="fld" for="${id}"><span>${label}</span><span class="inp">${unit === '$' ? '<i>$</i>' : ''}<input id="${id}" type="number" inputmode="decimal" value="${val}" min="${min}" max="${max}" step="${step}">${unit && unit !== '$' ? `<i>${unit}</i>` : ''}</span>${help ? `<small>${help}</small>` : ''}</label>`;
const read = (el, id, min, max) => { const v = parseFloat(el.querySelector('#' + id).value); return isFinite(v) ? clamp(v, min, max) : NaN; };

/* ---------- 1. AI Productivity & ROI Calculator ---------- */
const roi = el => {
  const F = [
    ['r-people', 'People on the team', 10, 1, 100000, 1, '', ''],
    ['r-hours', 'Hours per person per week on eligible tasks', 5, 0, 60, 0.5, 'h', 'Tasks AI could assist with, such as drafting, research or data prep.'],
    ['r-weeks', 'Working weeks per year', 48, 1, 52, 1, 'wk', ''],
    ['r-save', 'Time saved on those tasks', 25, 0, 90, 1, '%', 'Share of eligible time the tool saves for someone who uses it.'],
    ['r-adopt', 'Adoption rate', 80, 0, 100, 1, '%', 'Share of the team that actually uses it.'],
    ['r-rate', 'Loaded hourly cost', 50, 0, 2000, 1, '$', 'Salary plus benefits and overhead, per hour.'],
    ['r-impl', 'One-time implementation cost', 0, 0, 1e9, 100, '$', 'Setup, integration and training in year one.'],
    ['r-recur', 'Annual recurring cost', 5000, 0, 1e9, 100, '$', 'Licenses, usage fees and support.'],
    ['r-cash', 'Share of freed time that becomes cash savings', 0, 0, 100, 5, '%', 'Usually 0% unless you cut costs or hours. Freed time is capacity, not cash.']
  ];
  el.innerHTML = `<div class="tlay"><form class="tform" id="r-form" novalidate>${F.map(f => field(...f)).join('')}</form><div class="tout" id="r-out" aria-live="polite"></div></div>`;
  const calc = (p, s, a) => {
    const hours = p.people * p.hours * p.weeks * (s / 100) * (a / 100);
    const gross = hours * p.rate;
    const cost = p.impl + p.recur;
    const net = gross - cost;
    return { hours, gross, cost, net, roi: cost > 0 ? net / cost * 100 : NaN, payback: gross > 0 && cost > 0 ? cost / (gross / 12) : NaN, cash: gross * p.cash / 100 };
  };
  const draw = () => {
    const p = { people: read(el, 'r-people', 1, 100000), hours: read(el, 'r-hours', 0, 60), weeks: read(el, 'r-weeks', 1, 52), save: read(el, 'r-save', 0, 90), adopt: read(el, 'r-adopt', 0, 100), rate: read(el, 'r-rate', 0, 2000), impl: read(el, 'r-impl', 0, 1e9), recur: read(el, 'r-recur', 0, 1e9), cash: read(el, 'r-cash', 0, 100) };
    const out = el.querySelector('#r-out');
    if (Object.values(p).some(v => !isFinite(v))) { out.innerHTML = '<p class="warn">Enter a number in every field to see results.</p>'; return; }
    const b = calc(p, p.save, p.adopt);
    const sc = [['Conservative', p.save * 0.6, p.adopt * 0.75], ['Base case', p.save, p.adopt], ['Upside', Math.min(90, p.save * 1.4), Math.min(100, p.adopt * 1.15)]].map(([n, s, a]) => [n, s, a, calc(p, s, a)]);
    const sRows = [10, 20, 30, 40], aCols = [50, 75, 100];
    out.innerHTML = `
      <div class="tbig"><span>Net annual capacity value</span><b class="${b.net < 0 ? 'neg' : ''}">${usd(b.net)}</b><small>Value of time freed, minus year-one cost. Not cash savings unless you act on it.</small></div>
      <div class="kpis">
        <div><span>Hours recovered</span><b>${num(b.hours)} h</b></div>
        <div><span>Gross capacity value</span><b>${usd(b.gross)}</b></div>
        <div><span>Year-one cost</span><b>${usd(b.cost)}</b></div>
        <div><span>ROI</span><b>${b.cost > 0 ? pct(b.roi) : 'N/A'}</b></div>
        <div><span>Payback</span><b>${isFinite(b.payback) ? (b.payback < 1 ? 'Under 1 month' : b.payback.toFixed(1) + ' months') : 'N/A'}</b></div>
        <div><span>Realized cash savings</span><b>${usd(b.cash)}</b></div>
      </div>
      <h4>Scenarios</h4>
      <div class="scroll"><table class="tbl"><thead><tr><th>Scenario</th><th>Time saved</th><th>Adoption</th><th>Hours</th><th>Net value</th><th>ROI</th></tr></thead><tbody>
      ${sc.map(([n, s, a, r]) => `<tr${n === 'Base case' ? ' class="hl"' : ''}><td>${n}</td><td>${Math.round(s)}%</td><td>${Math.round(a)}%</td><td>${num(r.hours)}</td><td>${usd(r.net)}</td><td>${r.cost > 0 ? pct(r.roi) : 'N/A'}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="fine">Conservative uses 60% of your time-saved estimate and 75% of your adoption rate. Upside uses 140% and 115%, capped at 90% and 100%.</p>
      <h4>Sensitivity: net value by time saved and adoption</h4>
      <div class="scroll"><table class="tbl"><thead><tr><th>Time saved</th>${aCols.map(a => `<th>${a}% adopt</th>`).join('')}</tr></thead><tbody>
      ${sRows.map(s => `<tr><td>${s}%</td>${aCols.map(a => { const r = calc(p, s, a); return `<td class="${r.net < 0 ? 'neg' : ''}">${usd(r.net)}</td>`; }).join('')}</tr>`).join('')}
      </tbody></table></div>
      <div class="tact"><button type="button" class="tbtn" id="r-copy">Copy assumptions and results</button></div>
      <details class="meth"><summary>How this is calculated</summary><p>Hours recovered = people × eligible hours per week × weeks × time saved × adoption. Gross capacity value = hours recovered × loaded hourly cost. Net value = gross value minus one-time and annual cost. ROI = net value ÷ cost, shown as N/A when cost is zero. Payback = cost ÷ monthly gross value. Realized cash savings applies your cash share to gross value and is shown separately, because freed time only becomes cash when a business reduces spending or redeploys people to revenue work.</p><p>All math runs in your browser. Nothing you enter is stored or sent anywhere.</p></details>`;
    copy(out.querySelector('#r-copy'), () => `AINomics AI Productivity & ROI Calculator\nTeam: ${p.people} people, ${p.hours} eligible h/week, ${p.weeks} weeks, ${p.save}% time saved, ${p.adopt}% adoption, ${usd(p.rate)}/h loaded cost\nCosts: ${usd(p.impl)} one-time + ${usd(p.recur)} annual\nHours recovered: ${num(b.hours)}\nGross capacity value: ${usd(b.gross)}\nNet capacity value: ${usd(b.net)}\nROI: ${b.cost > 0 ? pct(b.roi) : 'N/A'}\nRealized cash savings (${p.cash}%): ${usd(b.cash)}\nCapacity value is not cash savings unless acted on.`);
  };
  el.querySelector('#r-form').addEventListener('input', draw);
  draw();
};

/* ---------- 2. AI Career Exposure Calculator (task-mix edition) ---------- */
const FAM = [
  ['Research and summarizing information', 0.85, 0.50],
  ['Writing, editing and documentation', 0.80, 0.45],
  ['Routine processing and data entry', 0.90, 0.75],
  ['Data analysis and modeling', 0.65, 0.35],
  ['Software, coding and technical work', 0.70, 0.30],
  ['Customer and client communication', 0.45, 0.25],
  ['Judgment, strategy and decisions', 0.30, 0.10],
  ['Relationships, negotiation and leadership', 0.20, 0.05],
  ['Physical, hands-on or in-person care', 0.05, 0.05]
];
const EX = {
  'Financial analyst': [7, 4, 3, 9, 2, 3, 6, 3, 0],
  'Accountant': [4, 4, 8, 7, 1, 3, 5, 2, 0],
  'Software developer': [4, 3, 2, 4, 10, 2, 5, 2, 0],
  'Marketing manager': [5, 7, 2, 4, 1, 5, 7, 6, 0],
  'Customer service representative': [3, 3, 6, 1, 0, 10, 2, 2, 0],
  'Paralegal': [8, 8, 6, 2, 0, 3, 3, 1, 0],
  'Registered nurse': [2, 3, 3, 1, 0, 5, 6, 4, 10],
  'Teacher': [3, 4, 3, 2, 0, 4, 5, 8, 7],
  'Electrician': [1, 1, 2, 1, 1, 3, 4, 2, 10]
};
const career = el => {
  el.innerHTML = `<div class="tlay"><div class="tform">
    <label class="fld" for="c-ex"><span>Start from an example role</span><select id="c-ex"><option value="">Choose a role, or build your own</option>${Object.keys(EX).map(k => `<option>${k}</option>`).join('')}</select><small>Examples are typical task mixes written by AINomics, not official occupation data. Adjust them to match your actual week.</small></label>
    <p class="flab">How much of your week goes to each kind of work? (0 = none, 10 = a lot)</p>
    ${FAM.map((f, i) => `<label class="sl" for="c-${i}"><span>${f[0]}</span><input id="c-${i}" type="range" min="0" max="10" step="1" value="5"><output id="c-o${i}">5</output></label>`).join('')}
  </div><div class="tout" id="c-out" aria-live="polite"></div></div>`;
  const draw = () => {
    const w = FAM.map((f, i) => +el.querySelector('#c-' + i).value);
    w.forEach((v, i) => el.querySelector('#c-o' + i).textContent = v);
    const sw = w.reduce((a, b) => a + b, 0), out = el.querySelector('#c-out');
    if (!sw) { out.innerHTML = '<p class="warn">Move at least one slider above zero to see your result.</p>'; return; }
    const score = 100 * w.reduce((a, v, i) => a + v * FAM[i][1], 0) / sw;
    const auto = 100 * w.reduce((a, v, i) => a + v * FAM[i][1] * FAM[i][2], 0) / sw;
    const aug = score - auto;
    const human = 100 * w.reduce((a, v, i) => a + (FAM[i][1] < 0.35 ? v : 0), 0) / sw;
    const band = score >= 70 ? 'High' : score >= 50 ? 'Moderate to high' : score >= 25 ? 'Moderate' : 'Low';
    const tips = score >= 50 ? 'Your week leans on tasks AI tools already handle well. The opportunity is to become the person who directs and checks that work: learn to use AI tools well in your field, and invest in the judgment, client and leadership skills that sit on the low-exposure side of the chart.' : score >= 25 ? 'Your work mixes AI-friendly tasks with human-intensive ones. Use AI to speed up the routine parts and redirect that time toward the decisions, relationships and expertise that make you hard to replace.' : 'Most of your week is hands-on, interpersonal or judgment-heavy, where today\u2019s AI tools help least. AI may still take over paperwork and scheduling around your core work, so it pays to learn the tools that handle those tasks.';
    const rows = FAM.map((f, i) => [f[0], f[1], w[i]]).filter(r => r[2] > 0).sort((a, b) => b[1] - a[1]);
    out.innerHTML = `
      <div class="tbig"><span>Task exposure score</span><b>${Math.round(score)}<em>/100</em></b><small>${band} exposure. This measures how much of your work AI tools can affect, not the chance you will lose your job.</small></div>
      <div class="split" role="img" aria-label="Augmentation ${Math.round(aug)}, automation ${Math.round(auto)}, less exposed ${Math.round(100 - score)}"><i style="width:${aug}%;background:var(--teal)"></i><i style="width:${auto}%;background:var(--hl,#e8452c)"></i><i style="width:${100 - score}%;background:var(--line)"></i></div>
      <div class="legend"><span><i style="background:var(--teal)"></i>AI helps you do it: ${Math.round(aug)}</span><span><i style="background:var(--hl,#e8452c)"></i>AI could do it for you: ${Math.round(auto)}</span><span><i style="background:var(--line)"></i>Less exposed: ${Math.round(100 - score)}</span></div>
      <div class="kpis"><div><span>Human-intensive share of your week</span><b>${Math.round(human)}%</b></div><div><span>Task families in your mix</span><b>${rows.length} of ${FAM.length}</b></div></div>
      <h4>Exposure by kind of work in your week</h4>
      <div class="bars">${rows.map(r => `<div class="brow"><span>${r[0]}</span><div><i style="width:${r[1] * 100}%"></i></div><b>${Math.round(r[1] * 100)}</b></div>`).join('')}</div>
      <h4>What this means</h4><p>${tips}</p>
      <div class="tact"><button type="button" class="tbtn" id="c-copy">Copy my result</button></div>
      <details class="meth"><summary>Methodology and limits</summary><p>Score = 100 × Σ(weight × exposure) ÷ Σ(weight), where weight is the time you assign to each kind of work and exposure is a 0 to 1 rating of how much current generative AI tools can perform or assist with it. Each exposure rating is split into augmentation (AI assists a person) and automation (AI performs the task with little human input).</p><p>This is a preliminary AINomics rubric covering nine broad task families, informed by published approaches such as the International Labour Organization's generative AI exposure index. It is not yet based on official occupation task data. An occupation-level version built on O*NET task statements and BLS wage data is in development. Exposure is not a prediction of job loss: many highly exposed jobs grow as AI makes workers more productive.</p><p>Everything runs in your browser. Nothing you enter is stored or sent.</p></details>`;
    copy(out.querySelector('#c-copy'), () => `My AINomics AI task exposure score: ${Math.round(score)}/100 (${band}).\nAI helps me do it: ${Math.round(aug)} | AI could do it for me: ${Math.round(auto)} | Less exposed: ${Math.round(100 - score)}\nExposure measures how much AI can affect my tasks, not the chance of losing my job.`);
  };
  el.querySelector('#c-ex').addEventListener('change', e => { const m = EX[e.target.value]; if (m) m.forEach((v, i) => el.querySelector('#c-' + i).value = v); draw(); });
  el.querySelectorAll('input[type=range]').forEach(r => r.addEventListener('input', draw));
  draw();
};

/* ---------- 3. AI Economy Monitor ---------- */
const IND = [
  ['Labor', 'Unemployment rate', '4.0%', '4.1% in October', 'November 2026', 'Released Dec 4, 2026', 'BLS Employment Situation', 'https://www.bls.gov/news.release/empsit.nr0.htm'],
  ['Labor', 'Nonfarm payroll change', '-6,000', '+144,000 in October (revised)', 'November 2026', 'Released Dec 4, 2026', 'BLS Employment Situation', 'https://www.bls.gov/news.release/empsit.nr0.htm'],
  ['Labor', 'Indeed Job Postings Index', '103.8', 'Feb 1, 2020 = 100', 'October 2026', 'Indeed Hiring Lab', 'Indeed Hiring Lab', 'https://hiringlab.indeed.com/'],
  ['Labor', 'Job cuts attributed to AI', '1,265', 'of 43,994 announced cuts', 'October 2026', 'Released Nov 5, 2026', 'Challenger, Gray & Christmas (via JobRoute)', 'https://www.jobroute.ai/blog/october-2026-ai-layoffs-fall-growth-without-hiring'],
  ['Prices and rates', 'Core CPI, monthly change', '+0.3%', 'Third straight 0.3% month', 'October 2026', 'Released Nov 10, 2026', 'BLS via CNBC', 'https://www.cnbc.com/2026/11/10/cpi-inflation-report-october-2026.html'],
  ['Prices and rates', 'Federal funds target range', '4.00 to 4.25%', '3.75 to 4.00% before Dec 9', 'December 2026', 'FOMC, Dec 9, 2026', 'CNBC', 'https://www.cnbc.com/2026/12/09/fed-rate-decision-december-2026-live-updates.html'],
  ['Prices and rates', 'Fed median projection, end of 2027', '4.6%', 'Policy rate, December projections', 'December 2026', 'FOMC, Dec 9, 2026', 'Seeking Alpha', 'https://seekingalpha.com/article/4976555-feds-interest-rate-decision-december-9-2026'],
  ['AI investment and risk', 'Big Tech 2026 capital spending guidance', '~$730B', 'Amazon, Alphabet, Microsoft, Meta; about $410B in 2025', '2026 guidance', 'Q3 earnings, Oct 28 to 29, 2026', 'ValueAdd VC tracker', 'https://valueaddvc.com/ai-spending'],
  ['AI investment and risk', 'Market contacts naming AI as a top financial risk', '87%', '50% in spring 2026', 'Fall 2026 survey', 'Fed Financial Stability Report, Nov 13, 2026', 'MLQ.ai summary', 'https://mlq.ai/news/fed-financial-stability-report-finds-ai-is-now-the-top-worry-for-the-financial-system-cited-by-87-of-market-contacts/'],
  ['AI investment and risk', 'OECD U.S. GDP growth forecast, 2026', '2.5%', '2.4% projected for 2027', '2026', 'OECD Economic Outlook, Dec 4, 2026', 'OECD', 'https://www.oecd.org/en/publications/2026/12/oecd-economic-outlook-volume-2026-issue-2_a0662bef.html']
];
const monitor = el => {
  const groups = [...new Set(IND.map(r => r[0]))];
  el.innerHTML = `<p class="fine">Last reviewed December 20, 2026. Each figure has its own release date and source. There is no combined score, and these figures do not by themselves show that AI caused any change.</p>${groups.map(g => `<h4>${g}</h4><div class="inds">${IND.filter(r => r[0] === g).map(r => `<div class="ind"><span class="il">${r[1]}</span><b>${r[2]}</b><span class="ip">${r[3]}</span><span class="id">${r[4]} \u00b7 ${r[5]}</span><a href="${r[7]}" target="_blank" rel="noopener">Source: ${r[6]}</a></div>`).join('')}</div>`).join('')}<details class="meth"><summary>About this monitor</summary><p>The monitor tracks a curated set of labor, price, rate and AI investment indicators that matter for understanding how AI is affecting the economy. Values are entered by AINomics from official releases and reputable reporting, and updated as new data is published. Rates are compared in percentage points, not percent changes. A future version will pull approved series automatically from FRED, BLS and the Census Bureau's business AI adoption survey.</p></details>`;
};

/* ---------- 4. AI Filings Watch (preview of the Stock & Filings Tracker) ---------- */
const CO = [
  ['NVIDIA', 'NVDA', 'Q3 fiscal 2027, quarter ended Oct 25, 2026', [['Revenue', '$115.8B', 'up 103% year over year'], ['Data center revenue', '$107.6B', 'up 110%'], ['GAAP gross margin', '74.8%', '']], 'Data center products, which power AI training and inference, made up about 93% of revenue in the quarter.', 'https://www.sec.gov/Archives/edgar/data/0001045810/000104581026000088/q3fy27pr.htm'],
  ['Broadcom', 'AVGO', 'Q4 fiscal 2026, quarter ended Nov 1, 2026', [['Revenue', '$35.4B', 'up 97%'], ['AI semiconductor revenue', '$22.3B', 'up 245%'], ['Next-quarter AI revenue guidance', '$26.0B', '']], 'AI chips, mostly custom accelerators built with large cloud customers, were roughly 63% of revenue.', 'https://www.sec.gov/Archives/edgar/data/0001730168/000173016826000089/avgo-11012026x8kxex99.htm'],
  ['Oracle', 'ORCL', 'Q2 fiscal 2027, reported Dec 14, 2026', [['Revenue', '$22.1B', 'up 38%'], ['Cloud infrastructure revenue', '$10.0B', 'up 146%'], ['Remaining performance obligations', '$638B', 'up $115B']], 'Oracle reported $42 billion of new cloud infrastructure contracts in the quarter and completed a gigawatt-scale AI data center in Abilene, Texas.', 'https://www.sec.gov/Archives/edgar/data/0001341439/000119312526495937/orcl-ex99_1.htm']
];
const filings = el => {
  el.innerHTML = `<p class="fine">Facts below come from each company's earnings release filed with the SEC. No prices, ratings or buy and sell signals. Not investment advice.</p><div class="cos">${CO.map(c => `<div class="co"><div class="coh"><b>${c[0]}</b><span>${c[1]}</span></div><span class="id">${c[2]}</span><div class="cm">${c[3].map(m => `<div><span>${m[0]}</span><b>${m[1]}</b><small>${m[2]}</small></div>`).join('')}</div><p><span class="tagok">AI exposure: evidenced</span> ${c[4]}</p><a href="${c[5]}" target="_blank" rel="noopener">Read the filing on SEC.gov</a></div>`).join('')}</div><details class="meth"><summary>About this preview</summary><p>This is an early preview of the AINomics Stock and Filings Tracker. The full version will cover 50 public companies using SEC EDGAR company data, with normalized revenue, R&amp;D and segment figures, dated AI evidence notes, and a link to the exact filing location for every claim. An "evidenced" AI classification means the company's own filing describes AI products or revenue, not that a keyword appeared.</p></details>`;
};

const soon = (needs) => el => { el.innerHTML = `<div class="soonbox"><p>${needs}</p><a class="btn p" href="#join">Get notified when it launches</a></div>`; };

/* ---------- 5. Salary Intelligence Explorer ---------- */
/* Curated subset of BLS Occupational Employment & Wage Statistics (OEWS),
   May 2024 release. Each row: [SOC, title, group, p10, p25, median, p75, p90, totalEmployment, blsUrl].
   Figures are annual wages in USD. Every row links to its BLS occupation page so users can verify
   the current numbers at the source. Expansion to the full 800-occupation set and metro breakdowns
   is pending a BLS data import. */
const OEWS = [
  // --- Tech & Data ---
  ['15-1252', 'Software Developers', 'Tech & Data', 77020, 100190, 132270, 171790, 208620, 1656880, 'https://www.bls.gov/oes/current/oes151252.htm'],
  ['15-1211', 'Computer Systems Analysts', 'Tech & Data', 60500, 77960, 103800, 132110, 165100, 540200, 'https://www.bls.gov/oes/current/oes151211.htm'],
  ['15-1212', 'Information Security Analysts', 'Tech & Data', 69210, 93140, 124910, 156330, 192670, 180720, 'https://www.bls.gov/oes/current/oes151212.htm'],
  ['15-1242', 'Database Administrators', 'Tech & Data', 59910, 76370, 101510, 131920, 164330, 118530, 'https://www.bls.gov/oes/current/oes151242.htm'],
  ['15-2051', 'Data Scientists', 'Tech & Data', 61880, 83640, 112590, 149530, 194410, 202950, 'https://www.bls.gov/oes/current/oes152051.htm'],
  ['15-2041', 'Statisticians', 'Tech & Data', 61710, 76090, 104860, 131290, 161620, 32670, 'https://www.bls.gov/oes/current/oes152041.htm'],
  ['15-1254', 'Web Developers', 'Tech & Data', 46900, 61270, 92750, 124020, 165330, 86250, 'https://www.bls.gov/oes/current/oes151254.htm'],
  ['15-1299', 'Computer Occupations, Other', 'Tech & Data', 59310, 78710, 104920, 134640, 168240, 416830, 'https://www.bls.gov/oes/current/oes151299.htm'],
  // --- Finance & Business ---
  ['11-3031', 'Financial Managers', 'Finance & Business', 81410, 110980, 156100, 208000, 239200, 787930, 'https://www.bls.gov/oes/current/oes113031.htm'],
  ['13-2051', 'Financial Analysts', 'Finance & Business', 61110, 73120, 99890, 133210, 175720, 379440, 'https://www.bls.gov/oes/current/oes132051.htm'],
  ['13-2052', 'Personal Financial Advisors', 'Finance & Business', 49040, 69460, 99580, 171190, 239200, 272190, 'https://www.bls.gov/oes/current/oes132052.htm'],
  ['13-2011', 'Accountants and Auditors', 'Finance & Business', 50440, 62360, 81680, 107550, 138060, 1538380, 'https://www.bls.gov/oes/current/oes132011.htm'],
  ['15-2011', 'Actuaries', 'Finance & Business', 73460, 90830, 125770, 168120, 222040, 26550, 'https://www.bls.gov/oes/current/oes152011.htm'],
  ['13-1111', 'Management Analysts', 'Finance & Business', 54030, 69130, 99410, 136530, 175860, 950960, 'https://www.bls.gov/oes/current/oes131111.htm'],
  ['13-1161', 'Market Research Analysts', 'Finance & Business', 42350, 55550, 76950, 113690, 156290, 793220, 'https://www.bls.gov/oes/current/oes131161.htm'],
  ['11-2021', 'Marketing Managers', 'Finance & Business', 78800, 104880, 157620, 209200, 239200, 316440, 'https://www.bls.gov/oes/current/oes112021.htm'],
  ['19-3011', 'Economists', 'Finance & Business', 68070, 91690, 115730, 158670, 221200, 15560, 'https://www.bls.gov/oes/current/oes193011.htm'],
  // --- Legal ---
  ['23-1011', 'Lawyers', 'Legal', 71910, 97900, 151160, 208000, 239200, 731340, 'https://www.bls.gov/oes/current/oes231011.htm'],
  ['23-2011', 'Paralegals and Legal Assistants', 'Legal', 38610, 47180, 60970, 78570, 98830, 362870, 'https://www.bls.gov/oes/current/oes232011.htm'],
  // --- Healthcare ---
  ['29-1141', 'Registered Nurses', 'Healthcare', 63720, 75920, 86070, 100720, 132680, 3300230, 'https://www.bls.gov/oes/current/oes291141.htm'],
  ['29-1051', 'Pharmacists', 'Healthcare', 85210, 118840, 136030, 157270, 170280, 331700, 'https://www.bls.gov/oes/current/oes291051.htm'],
  ['29-1171', 'Nurse Practitioners', 'Healthcare', 94530, 108760, 126260, 149640, 170870, 303360, 'https://www.bls.gov/oes/current/oes291171.htm'],
  ['29-1216', 'Family Medicine Physicians', 'Healthcare', 73770, 173890, 224460, 239200, 239200, 109120, 'https://www.bls.gov/oes/current/oes291216.htm'],
  // --- Education ---
  ['25-1011', 'Business Teachers, Postsecondary', 'Education', 46470, 65630, 97090, 141630, 198950, 85610, 'https://www.bls.gov/oes/current/oes251011.htm'],
  ['25-2021', 'Elementary School Teachers', 'Education', 46760, 54830, 63680, 81790, 103400, 1377800, 'https://www.bls.gov/oes/current/oes252021.htm'],
  // --- Service ---
  ['41-2031', 'Retail Salespersons', 'Service & Sales', 23820, 27650, 33900, 43080, 55610, 3666650, 'https://www.bls.gov/oes/current/oes412031.htm'],
  ['43-4051', 'Customer Service Representatives', 'Service & Sales', 29690, 33930, 39680, 50160, 62930, 2823190, 'https://www.bls.gov/oes/current/oes434051.htm'],
  ['41-3031', 'Securities, Commodities, and Financial Services Sales Agents', 'Service & Sales', 42350, 56950, 76900, 142170, 239200, 462760, 'https://www.bls.gov/oes/current/oes413031.htm'],
  // --- Trades ---
  ['47-2111', 'Electricians', 'Trades & Construction', 41960, 50340, 62350, 80780, 104180, 712580, 'https://www.bls.gov/oes/current/oes472111.htm'],
  ['47-2152', 'Plumbers, Pipefitters, and Steamfitters', 'Trades & Construction', 40420, 50160, 62970, 83730, 107560, 490200, 'https://www.bls.gov/oes/current/oes472152.htm'],
  // --- Operations & Management ---
  ['11-1021', 'General and Operations Managers', 'Operations & Management', 50780, 70990, 101280, 157550, 220690, 3517160, 'https://www.bls.gov/oes/current/oes111021.htm'],
  ['13-2041', 'Credit Analysts', 'Finance & Business', 46190, 58780, 79420, 107810, 146080, 73940, 'https://www.bls.gov/oes/current/oes132041.htm']
];
const SAL_RELEASE = 'May 2024';
const SAL_URL = 'https://www.bls.gov/oes/current/oes_nat.htm';

const salary = el => {
  el.innerHTML = `
    <p class="fine">Annual wages from the US Bureau of Labor Statistics Occupational Employment &amp; Wage Statistics (OEWS) program, ${SAL_RELEASE} release. Figures capped by BLS at $239,200 are shown as ">= $239,200". Every row links to its BLS occupation page so you can verify the current number at the source. Metro breakdowns and the full 800-occupation set will follow a BLS data import.</p>
    <div class="tform" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,220px);gap:12px;align-items:end;padding:16px;margin-bottom:18px">
      <label class="fld" for="s-q" style="margin:0"><span>Search occupations</span><span class="inp"><input id="s-q" type="search" placeholder="e.g. analyst, nurse, developer"></span></label>
      <label class="fld" for="s-g" style="margin:0"><span>Group</span><select id="s-g"></select></label>
    </div>
    <div id="s-grid"></div>
    <div id="s-detail" aria-live="polite"></div>
    <details class="meth"><summary>About this explorer</summary><p>Source: US Bureau of Labor Statistics, Occupational Employment and Wage Statistics (OEWS) program, National ${SAL_RELEASE} release. Percentiles are the 10th, 25th, 50th (median), 75th and 90th of annual wage distributions, published for each Standard Occupational Classification (SOC) code. BLS caps individual wage reports at $115.00 per hour or $239,200 per year; percentiles at that cap are shown as "&gt;= $239,200". Employment is the total number of US workers in the occupation.</p><p>This preview covers ${OEWS.length} occupations curated by AINomics; the full OEWS set includes roughly 800. Each row links to the official BLS page for the occupation so you can verify today's figure at the source. Metro-level breakdowns, and a monthly refresh from the BLS Public Data API, are on the roadmap.</p></details>
  `;
  const CAP = 239200;
  const money = n => n >= CAP ? '&ge; $' + CAP.toLocaleString('en-US') : '$' + Math.round(n).toLocaleString('en-US');
  const groups = ['All', ...new Set(OEWS.map(r => r[2]))];
  const gSel = el.querySelector('#s-g');
  gSel.innerHTML = groups.map(g => `<option>${g}</option>`).join('');
  const q = el.querySelector('#s-q'), grid = el.querySelector('#s-grid'), det = el.querySelector('#s-detail');
  const maxP90 = Math.max(...OEWS.map(r => r[7])); // use p75 ceiling for better scale
  const chartMax = Math.min(CAP, maxP90 * 1.05);
  let selected = null;

  const drawDetail = soc => {
    const r = OEWS.find(x => x[0] === soc);
    if (!r) { det.innerHTML = ''; return; }
    const [code, title, grp, p10, p25, p50, p75, p90, emp, url] = r;
    const bars = [
      ['10th percentile', p10, 'What the lowest-paid 10% earn below'],
      ['25th percentile', p25, 'Lower quartile'],
      ['Median (50th)', p50, 'Half earn less, half more'],
      ['75th percentile', p75, 'Upper quartile'],
      ['90th percentile', p90, 'Top 10% earn above']
    ];
    det.innerHTML = `
      <div class="tbig" style="margin-top:16px"><span>${title} &middot; ${grp}</span><b>${money(p50)}<em style="font-size:.4em;opacity:.7"> median</em></b><small>SOC ${code} &middot; ${emp.toLocaleString('en-US')} workers nationally</small></div>
      <h4>Annual wage distribution</h4>
      <div class="bars">
        ${bars.map(([lbl, v, hint]) => `<div class="brow" title="${hint}"><span>${lbl}</span><div><i style="width:${Math.min(100, v / chartMax * 100)}%"></i></div><b>${money(v)}</b></div>`).join('')}
      </div>
      <div class="kpis" style="margin-top:14px">
        <div><span>Spread (p90 &minus; p10)</span><b>${money(p90 - p10)}</b></div>
        <div><span>Median vs p10</span><b>${(p50 / p10).toFixed(1)}x</b></div>
        <div><span>p90 vs median</span><b>${(p90 / p50).toFixed(1)}x</b></div>
      </div>
      <div class="tact"><a class="tbtn" href="${url}" target="_blank" rel="noopener">View this occupation on BLS.gov</a></div>
      <p class="fine" style="margin-top:12px">Source: BLS OEWS National ${SAL_RELEASE}, SOC ${code}. <a href="${url}" target="_blank" rel="noopener" style="color:var(--accent)">bls.gov</a></p>
    `;
  };

  const drawGrid = () => {
    const needle = q.value.trim().toLowerCase();
    const group = gSel.value;
    const rows = OEWS.filter(r => (group === 'All' || r[2] === group) && (!needle || r[1].toLowerCase().includes(needle) || r[2].toLowerCase().includes(needle) || r[0].includes(needle)));
    if (!rows.length) { grid.innerHTML = '<p class="warn">No occupations match that search. Try a broader term.</p>'; det.innerHTML = ''; return; }
    rows.sort((a, b) => b[5] - a[5]);
    grid.innerHTML = `<div class="scroll"><table class="tbl" id="s-tbl" style="min-width:560px">
      <thead><tr><th>Occupation</th><th>Group</th><th>Median</th><th>p10 &rarr; p90</th><th>US workers</th></tr></thead>
      <tbody>${rows.map(r => `<tr data-soc="${r[0]}" style="cursor:pointer" class="${selected === r[0] ? 'hl' : ''}"><td style="color:var(--ink);font-weight:700">${r[1]}</td><td style="color:var(--mute);font:italic 14px var(--serif)">${r[2]}</td><td>${money(r[5])}</td><td style="color:var(--mute)">${money(r[3])} &rarr; ${money(r[7])}</td><td>${r[8].toLocaleString('en-US')}</td></tr>`).join('')}</tbody>
    </table></div>`;
    grid.querySelectorAll('tr[data-soc]').forEach(tr => tr.addEventListener('click', () => { selected = tr.dataset.soc; drawGrid(); drawDetail(selected); det.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }));
    if (!selected && rows.length) { selected = rows[0][0]; drawDetail(selected); grid.querySelector(`tr[data-soc="${selected}"]`)?.classList.add('hl'); }
    else if (selected && rows.some(r => r[0] === selected)) drawDetail(selected);
    else { selected = rows[0][0]; drawDetail(selected); }
  };
  q.addEventListener('input', () => { selected = null; drawGrid(); });
  gSel.addEventListener('change', () => { selected = null; drawGrid(); });
  drawGrid();
};

const list = [
  { id: 'career', title: 'AI Career Exposure Calculator', status: 'Live', art: 'jobs', who: 'Professionals and students', dek: 'See how much of your work AI tools can affect, which tasks are most exposed and where your human advantage lies.', render: career },
  { id: 'roi', title: 'AI Productivity & ROI Calculator', status: 'Live', art: 'productivity', who: 'Executives and business owners', dek: 'Model the time, value and payback of an AI rollout with assumptions you can challenge line by line.', render: roi },
  { id: 'monitor', title: 'AI Economy Monitor', status: 'Live', art: 'global', who: 'Economists, journalists and investors', dek: 'The labor, inflation, rate and AI investment numbers that matter, each with its release date and source.', render: monitor },
  { id: 'filings', title: 'AI Filings Watch', status: 'Preview', art: 'chips', who: 'Investors and financial writers', dek: 'What AI companies actually report in their SEC filings, separated from the market narrative.', render: filings },
  { id: 'salary', title: 'Salary Intelligence Explorer', status: 'Preview', art: 'debt', who: 'Job seekers and career advisers', dek: 'Official pay percentiles by occupation, with national comparisons and outlook, straight from the BLS OEWS program.', render: salary },
  { id: 'jobs', title: 'AI & Finance Jobs Tracker', status: 'Coming soon', art: 'spending', who: 'Students and experienced hires', dek: 'Verified openings across AI, data, finance and economics, linked to the original posting.', render: soon('The Jobs Tracker will list verified roles from USAJOBS and permitted employer job feeds, filtered by role, level and location, with every listing linked to the original posting and removed as soon as it closes. It is waiting on approved feed connections.') },
  { id: 'directory', title: 'AI Company Intelligence Directory', status: 'Coming soon', art: 'governance', who: 'Founders and analysts', dek: 'Source-backed profiles of the companies building the AI economy, searchable by sector and model.', render: soon('The directory will launch with 100 verified company profiles across infrastructure, applications and data tooling, each with an authoritative source link and verification date. Profiles are being researched and reviewed now.') }
];
return { list };
})();
