# Weekly news routine ("AINomics in the News")

Runs every Monday. In the Claude artifact version this ran as a Claude scheduled task that patched news.js in the artifact. In the GitHub + Vercel version it edits `public/news.js` in the repo and pushes, and Vercel redeploys.

## Option A: run it by hand in Claude Code (simplest)
Each Monday, open the repo in Claude Code and paste the prompt below.

## Option B: automate it
Create a Claude Code scheduled routine (or a GitHub Action that calls Claude Code) on a Monday-morning schedule with the prompt below. Give it permission to push to a branch and open a pull request, so you can approve before it goes live, or to push to `main` if you trust it to publish directly.

## The prompt

```
You maintain the "AINomics in the News" section of this repo. Follow CLAUDE.md exactly.

1. Read public/news.js. If a week object for today's Monday already exists, stop and say so.
2. Research news from the previous Monday through Sunday using web search (thorough mode) and fetch the
   articles you rely on. Pick the 3 most important stories where AI meets markets, finance, the economy or
   economic policy (4 if the week was unusually big). Avoid topics covered in the last two weeks unless
   there is a major new development. Every figure must come from a source you actually read this run.
3. Write each story following the editorial rules in CLAUDE.md (structure, 350 to 650 words, bold economic
   concept, "Our take" ending, no em or en dashes, original wording, at most one short quote, 2+ sources).
4. Insert the new week object at the START of the window.NEWS array. Do not change or remove older weeks.
   Use new unique slugs. topic must be one of the allowed values. Put the most important story first.
5. Run `npm run check` and fix every ERROR.
6. Commit with the message "News: week of <Month D, YYYY>" and push (or open a PR if configured).
7. Reply with the 3 headlines and whether the push succeeded.
```
