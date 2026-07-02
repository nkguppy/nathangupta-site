/**
 * Build-time prerender — per-route static HTML meta for crawlers and JS-less
 * scrapers (LinkedIn/Slack/WhatsApp/X unfurlers, most AI scrapers read only
 * the head; Google runs JS and sees the full app either way).
 *
 * Runs after `vite build` (see package.json "build"). For each of the 10
 * routes it clones dist/index.html, rewrites the title, description,
 * canonical and og/twitter tags from src/data/site.ts, adds article tags +
 * BlogPosting
 * JSON-LD + a full-text <noscript> body on posts, writes
 * dist/<route>/index.html (Netlify serves real files before the /* SPA
 * fallback), and emits dist/sitemap.xml from the same route table.
 *
 * Design contracts:
 * - FAIL-LOUD: every rewrite must match EXACTLY once or the build throws.
 *   If you edit index.html's head and this breaks, update the patterns here —
 *   that is by design (no silent wrong meta).
 * - site.ts and src/lib/og.ts must stay loadable under plain Node type
 *   stripping (no '@/' aliases, no runtime deps) — they are imported directly.
 * - The temporary noindex meta rides along into every prerendered file; the
 *   launch-day flip (remove the meta + the /* stanza in public/_headers) needs
 *   only a rebuild + push to propagate everywhere.
 * - #root stays EMPTY: the SPA hydrates exactly as before (zero visual risk).
 * - og:image cards must exist in dist/og/ — hard assert ("run npm run og").
 *
 * Node ≥22.18 (type stripping on by default) — local Node 26 and Netlify's
 * NODE_VERSION=22 both qualify.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { about, parseSpans, posts, postWordCount, seo, workMeta, writingMeta, caseStudies } from '../src/data/site.ts'
import type { Post } from '../src/data/site.ts'
import { ogAltForTitle, ogImageForPath } from '../src/lib/og.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')

const esc = (t: string) =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Replace exactly one match or throw — the guard against silent wrong meta.
 *  Replacement runs through a function so `$` in content is never treated as
 *  a substitution pattern. */
function replaceOne(
  html: string,
  pattern: RegExp,
  replacement: string | ((...groups: string[]) => string),
  label: string,
): string {
  const matches = html.match(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g'))
  if (!matches || matches.length !== 1)
    throw new Error(
      `prerender: expected exactly 1 match for ${label}, found ${matches?.length ?? 0}. ` +
        `index.html's head changed — update scripts/prerender.ts to match (fail-loud by design).`,
    )
  return html.replace(pattern, typeof replacement === 'string' ? () => replacement : replacement)
}

/* ───────────────────────── route table ───────────────────────── */

type Route = {
  path: string
  title: string
  description: string
  post?: Post
  noscript?: string
  /** the prerendered 404 shell: robots noindex instead of a canonical */
  notFound?: boolean
}

// Static-route lastmod: bump when a push changes page copy/structure.
const STATIC_LASTMOD = '2026-07-01'

/** Essay text → HTML with the markdown-lite spans resolved (links/emphasis). */
const spanHtml = (text: string) =>
  parseSpans(text)
    .map((s) =>
      s.href
        ? `<a style="color:#7C84F2" href="${esc(s.href)}">${esc(s.text)}</a>`
        : s.em
          ? `<em>${esc(s.text)}</em>`
          : esc(s.text),
    )
    .join('')

const p = (text: string) => `<p style="margin:0 0 1rem">${esc(text)}</p>`
const h1 = (text: string) =>
  `<h1 style="font-size:1.7rem;margin:0 0 .25rem;font-weight:600">${esc(text)}</h1>`
const sub = (text: string) => `<p style="color:#9A9CA3;margin:0 0 1.25rem">${esc(text)}</p>`

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(iso),
  )

function sourcesHtml(post: Post): string {
  if (!post.sources || post.sources.length === 0) return ''
  const items = post.sources
    .map((s) => `<li style="margin:0 0 .4rem"><a style="color:#7C84F2" href="${esc(s.href)}">${esc(s.label)}</a></li>`)
    .join('\n          ')
  return `
        <h2 style="font-size:1rem;margin:1.5rem 0 .5rem;font-weight:600">Sources &amp; further reading</h2>
        <ul style="margin:0 0 1rem;padding-left:1.25rem">
          ${items}
        </ul>`
}

function postNoscript(post: Post): string {
  const blocks = post.body
    .map((b) => {
      if (b.kind === 'h2') return `<h2 style="font-size:1.25rem;margin:1.5rem 0 .5rem;font-weight:600">${esc(b.text)}</h2>`
      if (b.kind === 'quote')
        return `<blockquote style="margin:1.25rem 0;padding-left:1rem;border-left:3px solid #7C84F2;color:#C9CAD1">${spanHtml(b.text)}</blockquote>`
      return `<p style="margin:0 0 1rem">${spanHtml(b.text)}</p>`
    })
    .join('\n        ')
  return `${h1(post.title)}
        ${sub(`${post.kind === 'essay' ? 'Essay' : 'Note'} · ${post.topic} · ${fmtDate(post.date)} · by Nathan Gupta, Cognitive Neuroscientist at AWA`)}
        ${p(post.dek)}
        ${blocks}${sourcesHtml(post)}`
}

const routes: Route[] = [
  { path: '/', title: seo.defaultTitle, description: seo.defaultDescription },
  {
    path: '/work',
    title: `Work · ${seo.titleSuffix}`,
    description: workMeta.intro,
    noscript: `${h1('Selected work — Nathan Gupta')}
        ${sub('Cognitive Neuroscientist at AWA · London')}
        ${p(workMeta.intro)}
        <ul style="margin:0 0 1rem;padding-left:1.25rem">
          ${caseStudies.map((c) => `<li style="margin:0 0 .5rem"><strong>${esc(c.name)}</strong> — ${esc(c.summary)}</li>`).join('\n          ')}
        </ul>`,
  },
  {
    path: '/writing',
    title: `Writing · ${seo.titleSuffix}`,
    description: writingMeta.intro,
    noscript: `${h1('Writing — Nathan Gupta')}
        ${sub('Notes and essays on the working mind')}
        ${p(writingMeta.intro)}
        <ul style="margin:0 0 1rem;padding-left:1.25rem">
          ${posts.map((post) => `<li style="margin:0 0 .5rem"><a style="color:#7C84F2" href="/writing/${post.slug}">${esc(post.title)}</a> — ${esc(post.dek)}</li>`).join('\n          ')}
        </ul>`,
  },
  {
    path: '/about',
    title: `About · ${seo.titleSuffix}`,
    description: about.lead,
    noscript: `${h1('About — Nathan Gupta')}
        ${sub('Cognitive Neuroscientist at AWA · London')}
        ${p(about.lead)}
        ${about.paragraphs.map(p).join('\n        ')}`,
  },
  ...posts.map((post) => ({
    path: `/writing/${post.slug}`,
    title: `${post.title} · ${seo.titleSuffix}`,
    description: post.dek,
    post,
    noscript: postNoscript(post),
  })),
  {
    path: '/404',
    title: `Page not found · ${seo.titleSuffix}`,
    description: 'That page does not exist. The homepage, the work and the writing all do.',
    notFound: true,
  },
]

/* ───────────────────────── transforms ───────────────────────── */

let template = readFileSync(join(dist, 'index.html'), 'utf8')

// Idempotency guard (fail-loud, like every rewrite): running prerender over an
// already-prerendered dist would stamp a second, homepage canonical onto every
// route and duplicate article/JSON-LD inserts. Demand a fresh vite build.
if (
  template.includes('rel="canonical"') ||
  template.includes('post-jsonld') ||
  template.includes('property="article:')
)
  throw new Error(
    'prerender: dist/index.html is already prerendered — run a fresh `vite build` first (`npm run build` does both).',
  )

// The CSP in public/_headers pins the single inline theme script by sha256 —
// if that script changes without the header, production silently loses the
// theme pre-paint. Fail the build loudly instead.
{
  const inline = template.match(/<script>([\s\S]*?)<\/script>/)
  if (!inline) throw new Error('prerender: inline theme script not found in dist/index.html')
  const hash = createHash('sha256').update(inline[1]).digest('base64')
  const headers = readFileSync(join(root, 'public', '_headers'), 'utf8')
  if (!headers.includes(`'sha256-${hash}'`))
    throw new Error(
      `prerender: CSP hash mismatch — the inline theme script changed. Update script-src in public/_headers to 'sha256-${hash}'.`,
    )
  // ...and the mesh path the warm-up fetches must be a real shipped file
  const mesh = inline[1].match(/fetch\('(\/brain_lo\.[a-z0-9]+\.bin)'/)
  if (mesh && !existsSync(join(dist, mesh[1].slice(1))))
    throw new Error(`prerender: theme-script mesh warm-up points at ${mesh[1]} which is not in dist/ — sync it with brainMeta.ts`)
}

// Critical font preloads — the LCP headline must never visibly paint in the
// fallback. Hashed filenames are discovered from dist/assets at build time so
// the links can never go stale.
{
  const assets = readdirSync(join(dist, 'assets'))
  const crit = ['fraunces-latin-opsz-normal', 'hanken-grotesk-latin-wght-normal'].map((stem) => {
    const f = assets.find((a) => a.startsWith(stem) && a.endsWith('.woff2'))
    if (!f) throw new Error(`prerender: expected critical font ${stem}*.woff2 in dist/assets`)
    return f
  })
  const preloads = crit
    .map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`)
    .join('\n    ')
  template = replaceOne(
    template,
    /<link rel="alternate" type="application\/rss\+xml"[^>]*\/>/,
    (m) => `${m}\n    ${preloads}`,
    'font preload insert',
  )
}

function renderRoute(route: Route): string {
  let html = template
  const url = route.path === '/' ? `${seo.origin}/` : `${seo.origin}${route.path}`
  const imagePath = ogImageForPath(route.path)
  const image = `${seo.origin}${imagePath}`
  const alt = ogAltForTitle(route.path === '/' ? undefined : route.post?.title ?? route.title.replace(` · ${seo.titleSuffix}`, ''))

  // og:image must exist in the built output — fail the build, don't ship a 404 card.
  if (!existsSync(join(dist, imagePath.slice(1))))
    throw new Error(`prerender: missing OG card ${imagePath} — run \`npm run og\` and commit public/og/.`)

  html = replaceOne(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(route.title)}</title>`, '<title>')
  html = replaceOne(
    html,
    /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/,
    route.notFound
      ? // a 404 must never claim a canonical URL — it gets a permanent noindex
        // instead (this one survives the TEMP-noindex launch flip)
        `<meta name="description" content="${esc(route.description)}" />\n    <meta name="robots" content="noindex" />`
      : `<meta name="description" content="${esc(route.description)}" />\n    <link rel="canonical" href="${url}" />`,
    'meta description (+canonical/robots insert)',
  )
  html = replaceOne(html, /<meta property="og:title" content="[\s\S]*?" \/>/, `<meta property="og:title" content="${esc(route.title)}" />`, 'og:title')
  html = replaceOne(
    html,
    /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/>/,
    `<meta property="og:description" content="${esc(route.description)}" />`,
    'og:description',
  )
  html = replaceOne(html, /<meta property="og:url" content="[\s\S]*?" \/>/, `<meta property="og:url" content="${url}" />`, 'og:url')
  html = replaceOne(html, /<meta property="og:image" content="[\s\S]*?" \/>/, `<meta property="og:image" content="${image}" />`, 'og:image')
  html = replaceOne(html, /<meta property="og:image:alt" content="[\s\S]*?" \/>/, `<meta property="og:image:alt" content="${esc(alt)}" />`, 'og:image:alt')
  html = replaceOne(html, /<meta name="twitter:title" content="[\s\S]*?" \/>/, `<meta name="twitter:title" content="${esc(route.title)}" />`, 'twitter:title')
  html = replaceOne(
    html,
    /<meta\s+name="twitter:description"\s+content="[\s\S]*?"\s*\/>/,
    `<meta name="twitter:description" content="${esc(route.description)}" />`,
    'twitter:description',
  )
  html = replaceOne(html, /<meta name="twitter:image" content="[\s\S]*?" \/>/, `<meta name="twitter:image" content="${image}" />`, 'twitter:image')

  if (route.post) {
    const post = route.post
    html = replaceOne(html, /<meta property="og:type" content="website" \/>/, `<meta property="og:type" content="article" />\n    <meta property="article:published_time" content="${post.date}" />\n    <meta property="article:author" content="Nathan Gupta" />`, 'og:type')
    const wc = postWordCount(post)
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.dek,
      datePublished: post.date,
      author: { '@type': 'Person', name: 'Nathan Gupta', url: seo.origin },
      image,
      mainEntityOfPage: url,
      wordCount: wc,
      timeRequired: `PT${Math.max(1, Math.round(wc / 220))}M`,
    }
    html = replaceOne(
      html,
      /<\/head>/,
      `  <script type="application/ld+json" id="post-jsonld">\n      ${JSON.stringify(jsonLd, null, 2).split('\n').join('\n      ')}\n    </script>\n  </head>`,
      '</head> (BlogPosting insert)',
    )
  }

  if (route.noscript) {
    const content = route.noscript
    html = replaceOne(
      html,
      /(<noscript>\s*<div[^>]*>)[\s\S]*?(<p style="margin:0">[\s\S]*?<\/p>\s*<\/div>\s*<\/noscript>)/,
      (_m, open, close) => `${open}\n        ${content}\n        ${close}`,
      '<noscript> body',
    )
  }

  return html
}

/* ───────────────────────── write output ───────────────────────── */

const written: { route: string; file: string; ogImage: string }[] = []
for (const route of routes) {
  const html = renderRoute(route)
  // /404 → a single flat 404.html (what netlify.toml's fallback serves)
  const rel =
    route.path === '/' ? 'index.html' : route.notFound ? '404.html' : `${route.path.slice(1)}/index.html`
  const file = join(dist, rel)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, html)
  written.push({ route: route.path, file: rel, ogImage: ogImageForPath(route.path) })
}

/* sitemap — same route table, no more hand-maintained drift */
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by scripts/prerender.ts at build time from src/data/site.ts. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .filter((r) => !r.notFound)
  .map((r) => {
    const loc = r.path === '/' ? `${seo.origin}/` : `${seo.origin}${r.path}`
    const lastmod = r.post ? r.post.date : STATIC_LASTMOD
    const changefreq = r.path === '/' || r.path === '/writing' ? 'weekly' : 'monthly'
    const priority = r.path === '/' ? '1.0' : r.post ? '0.6' : r.path === '/about' ? '0.7' : '0.8'
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
  })
  .join('\n')}
</urlset>
`
writeFileSync(join(dist, 'sitemap.xml'), sitemap)

/* RSS — full-content feed from the same posts table. Six essays with no feed
   is the most-noticed omission on a writing-led site; index.html carries the
   matching <link rel="alternate"> into every prerendered page. */
const postHtml = (post: Post) => {
  const body = post.body
    .map((b) =>
      b.kind === 'h2'
        ? `<h2>${esc(b.text)}</h2>`
        : b.kind === 'quote'
          ? `<blockquote>${spanHtml(b.text)}</blockquote>`
          : `<p>${spanHtml(b.text)}</p>`,
    )
    .join('\n')
  const sources =
    post.sources && post.sources.length > 0
      ? `\n<h2>Sources &amp; further reading</h2>\n<ul>\n${post.sources.map((s) => `<li><a href="${esc(s.href)}">${esc(s.label)}</a></li>`).join('\n')}\n</ul>`
      : ''
  return body + sources
}

const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Nathan Gupta — Writing</title>
    <link>${seo.origin}/writing</link>
    <atom:link href="${seo.origin}/feed.xml" rel="self" type="application/rss+xml" />
    <description>${esc(writingMeta.intro)}</description>
    <language>en-gb</language>
    <lastBuildDate>${new Date(posts[0].date).toUTCString()}</lastBuildDate>
${posts
  .map(
    (post) => `    <item>
      <title>${esc(post.title)}</title>
      <link>${seo.origin}/writing/${post.slug}</link>
      <guid isPermaLink="true">${seo.origin}/writing/${post.slug}</guid>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>
      <description>${esc(post.dek)}</description>
      <content:encoded><![CDATA[${postHtml(post)}]]></content:encoded>
    </item>`,
  )
  .join('\n')}
  </channel>
</rss>
`
writeFileSync(join(dist, 'feed.xml'), feed)

console.table(written)
console.log(`prerender: ${written.length} pages + sitemap.xml + feed.xml → dist/`)
