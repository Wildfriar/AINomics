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

## What's next

Once the plugin is live on your WordPress host and the REST endpoints return the imported content, the front end gets rewired. Two options there:

1. **Keep the current static site**, swap `news.js`, `articles.js` and `tools.js` for a build-step script that calls the REST API, writes the same shape of JS files, and triggers a Vercel rebuild on publish via a webhook.
2. **New Next.js front end** on Vercel that fetches directly from WordPress at request/build time. More work up front, more flexibility later.

Either way the plugin side is identical; the choice is about the front-end tradeoff.
