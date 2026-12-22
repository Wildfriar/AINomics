# AINomics WordPress backend

This folder holds the headless-WordPress backend for AINomics: a custom plugin that models the site's content (news stories, research articles, tools) as WordPress Custom Post Types and exposes everything through the WordPress REST API.

The front end on Vercel (the files under `public/`) stays separate — it reads from this WordPress instance via HTTP instead of from the static JS data files.

## What's here

| File | What it is |
| --- | --- |
| `ainomics-cms/` | The plugin source (PHP) |
| `ainomics-cms.zip` | The same plugin, zipped for drag-and-drop upload |
| `import.php` | One-shot migration script that imports all current news stories, articles and tools from `public/*.js` into WordPress |

## Deploy to your WordPress install

1. **Upload the plugin.** Log in to `/wp-admin` → **Plugins → Add New → Upload Plugin** → pick `wordpress/ainomics-cms.zip` → **Install Now** → **Activate**.
2. **Confirm the REST routes.** Visit these URLs in your browser and confirm each returns JSON (an empty `[]` is fine for now):
   - `https://your-wp-host/wp-json/wp/v2/news`
   - `https://your-wp-host/wp-json/wp/v2/articles`
   - `https://your-wp-host/wp-json/wp/v2/tools`
   - `https://your-wp-host/wp-json/ainomics/v1/site`
3. **Import the existing content.** You have two options:
   - **Via SSH / WP-CLI** (preferred): upload `import.php` to the WordPress root, then run `wp eval-file import.php /path/to/AINomics/public` from the host. The script creates every post with its meta fields filled in.
   - **Via plugin upload**: zip `import.php` into a one-file "importer" plugin and run it once, then delete it. We can wrap this cleanly if needed.
4. **Verify in admin.** `/wp-admin` should now show **News**, **Research**, and **Tools** in the left sidebar, each with the imported items.

## Content model

### News story (`news_story`, REST base `news`)
- `title` — headline
- `content` — HTML body (use `<p>`, `<h3>`, `<b>`, `<i>`, `<ul>`, `<li>`)
- `excerpt` — the dek
- `meta.news_dek` — one-sentence standfirst
- `meta.news_week_date` — ISO Monday, e.g. `2026-12-21`
- `meta.news_week_label` — human label, e.g. `Week of December 21, 2026`
- `meta.news_sources` — array of `[label, url]` pairs
- `meta.seo_description` — meta description override (155 chars)
- `meta.seo_og_image` — OG image URL override
- Taxonomy `news_section` — Markets, Fed, Jobs, etc.
- Taxonomy `news_topic` — fed, chips, markets, etc. (matches the front-end `topic` key)

### Research article (`research_article`, REST base `articles`)
- `title`, `content`, `excerpt`
- `meta.article_dek` — standfirst
- `meta.article_kicker` — short label above headline
- `meta.article_read_time` — e.g. `9 min read`
- `meta.article_stats` — array of `[value, label]` pairs for the stat row

### Tool (`ai_tool`, REST base `tools`)
- `title`, `excerpt`
- `meta.tool_slug` — matches the front-end tool ID (e.g. `salary`, `directory`)
- `meta.tool_status` — `Live`, `Preview`, or `Coming soon`
- `meta.tool_who` — who the tool is for
- `meta.tool_dek` — one-sentence description
- `meta.tool_art` — art key for thumbnail

## REST quick-reference

```
GET /wp-json/wp/v2/news?per_page=10&_embed=1
GET /wp-json/wp/v2/news?slug=<slug>
GET /wp-json/wp/v2/news-sections
GET /wp-json/wp/v2/news-topics
GET /wp-json/wp/v2/articles
GET /wp-json/wp/v2/articles?slug=<slug>
GET /wp-json/wp/v2/tools
GET /wp-json/ainomics/v1/site
```

All meta fields are exposed under the `meta` object on each post response (that's why we declared `show_in_rest` on every `register_post_meta` call).

## Front-end wiring (Vercel)

The front end stays the current static site and reads from WordPress at **build time**. `scripts/fetch-wp.js` pulls news, articles and tools from the REST API and writes `public/news.js`, `public/articles.js` and `public/tools-meta.js` in the exact shape the existing renderer expects. The rest of the build (news validation, per-page prerender, sitemap) runs on the freshly fetched data.

### One-time Vercel setup

1. In Vercel → **Settings → Environment Variables**, add:
   - `AINOMICS_WP_URL` = `https://your-wp-host` (no trailing slash)
   - `AINOMICS_WP_REQUIRED` = `1` (so a broken WP fails the build cleanly; leave unset if you want builds to fall back to whatever `news.js` is in the repo)
2. In Vercel → **Settings → Git → Deploy Hooks**, create a hook (name: "WordPress publish"), copy the URL.
3. In WordPress → **Settings → AINomics**, paste that deploy-hook URL and save.

From that point on, every publish/update/delete of a News story, Research article or Tool in WordPress POSTs to the Vercel deploy hook and rebuilds the front end against the latest WP content.

### How the build flow runs

```
npm run build
└─ node scripts/fetch-wp.js         ← pulls from WordPress, overwrites public/*.js
   └─ node scripts/validate-news.js ← lints the fetched news
      └─ node scripts/prerender.js  ← regenerates /news/*, /articles/*, /tools/*, sitemap.xml
```

### Fallback behavior

- Unset `AINOMICS_WP_URL` → build skips the fetch and ships whatever `news.js` / `articles.js` are already in the repo. Lets you keep pushing to the branch without WordPress running.
- Set `AINOMICS_SKIP_WP=1` → same effect, even if the URL is set. Useful for one-off builds.
- WP unreachable at build time → build continues with the repo copy unless `AINOMICS_WP_REQUIRED=1`, then it fails.
