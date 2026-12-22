# AINomics build roadmap

Work through these in order with Claude Code. Each phase ships on its own.

## Phase 0: move to GitHub + Vercel (no code changes)
- [ ] Push this folder to a private GitHub repo (see README).
- [ ] Import into Vercel, confirm the deploy matches the Claude artifact.
- [ ] Add the custom domain.
- [ ] Turn on Vercel Web Analytics.

## Phase 1: make it a real site
- [ ] **Newsletter form**: connect the Join form to Beehiiv or Kit (a Vercel serverless function in `/api/subscribe` that posts to the provider; API key in Vercel environment variables, never in the repo). Show real success and error messages.
- [ ] SEO basics: page description, Open Graph and Twitter card tags, favicon, `robots.txt`, `sitemap.xml`.
- [ ] Privacy policy and terms pages (needed once you collect emails).
- [ ] Replace "Contact" and "Partnerships" footer links (they point to the Join section) with a real contact email or form.

## Phase 2: give content real URLs
Right now every story lives on one page behind a `#hash`. Search engines index that poorly.
- [ ] Migrate to a static site generator that reads the same data files: **Astro** is the recommended fit (fast static output, easy Markdown, works on Vercel with zero config). Next.js works too if you want an app later.
- [ ] Routes: `/news/<slug>`, `/news/week/<YYYY-MM-DD>`, `/research/<slug>`, `/tools/<id>`, `/glossary`.
- [ ] Keep the current design, colors, fonts and illustrations exactly.
- [ ] Move stories from `news.js` to one Markdown file per story (front matter: slug, topic, section, title, dek, week, sources). Update `scripts/validate-news.js` and `docs/WEEKLY_NEWS_ROUTINE.md` to match.
- [ ] RSS feed for News.
- [ ] Redirect old `/#news-slug` links to the new URLs with a small script.

## Phase 3: live data for the tools
- [ ] AI Economy Monitor: pull indicators automatically (FRED API for rates, CPI, payrolls; company filings for capex) with a scheduled job (Vercel Cron) that writes JSON.
- [ ] AI Filings Watch: pull SEC EDGAR filings and flag AI and capex mentions. Move from Preview to Live.
- [ ] Build the three "Coming soon" tools: Salary Intelligence Explorer, AI & Finance Jobs Tracker, AI Company Intelligence Directory.

## Phase 4: monetization
- [ ] Accounts and login (Clerk or Supabase Auth).
- [ ] Stripe subscriptions for AINomics Pro (or use the newsletter platform's paid tier).
- [ ] Gate Pro content: data downloads, saved scenarios, archive.
- [ ] Sponsor slot component in News and the Briefing.

## Phase 5: data products
- [ ] Public API for monitor and filings datasets, with API keys and usage tiers.
- [ ] Quarterly "State of AINomics" report pages and checkout.
