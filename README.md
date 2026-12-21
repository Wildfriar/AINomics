# AINomics website

The Science of Financial and Economic Intelligence.

This folder is the complete AINomics site, exported from the Claude artifact version on December 21, 2026 (7 weekly news issues, 21 stories, 4 research articles, 7 tools). It is a static site: no framework, no database, nothing to compile.

Project rules and architecture for Claude Code are in **CLAUDE.md**. The business model is in **docs/BUSINESS_PLAN.md**, the build roadmap in **docs/ROADMAP.md**, and the Monday news routine in **docs/WEEKLY_NEWS_ROUTINE.md**.

## 1. Preview it on your computer

Double-click `public/index.html` to open it in a browser. Or, with Node installed:

```
npm run dev
```
then open http://localhost:3000

## 2. Put it on GitHub

1. Create a free account at github.com if you don't have one.
2. Create a new **private** repository named `ainomics` (no README, no .gitignore; this folder already has them).
3. In a terminal inside this folder:
```
git init
git add .
git commit -m "AINomics site v1, exported from Claude"
git branch -M main
git remote add origin https://github.com/<your-username>/ainomics.git
git push -u origin main
```
(Or install GitHub Desktop, choose "Add existing repository", pick this folder and click Publish.)

## 3. Deploy on Vercel

1. Sign in at vercel.com with your GitHub account.
2. **Add New > Project**, import the `ainomics` repo.
3. Framework preset: **Other**. Leave build settings alone; `vercel.json` already sets the output folder to `public` and runs the news validator as the build.
4. Click **Deploy**. You get a URL like `ainomics.vercel.app`.
5. From then on, every push to `main` redeploys automatically.

## 4. Custom domain

Vercel project > **Settings > Domains** > add your domain (for example ainomics.com), then set the DNS records Vercel shows you at your registrar. HTTPS is automatic.

## 5. Working on it with Claude Code

Open this folder in Claude Code. It reads CLAUDE.md automatically. Good first prompts:
- "Read CLAUDE.md and docs/ROADMAP.md, then do Phase 1."
- "Run the weekly news routine in docs/WEEKLY_NEWS_ROUTINE.md for this Monday."

## Checks
```
npm run check
```
validates news.js (Mondays, unique slugs, valid topics, 2+ sources, no dashes, word counts, allowed HTML).
