import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { seo } from '@/data/site'
import { ogAltForTitle, ogImageForPath } from '@/lib/og'

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/**
 * Per-route document title, description, social card and canonical URL for the
 * client-side head. Pass a page title and description; the document title
 * becomes "<title> · Nathan Gupta", or the full default on the home route.
 * og:url and the canonical link track the actual path (trailing slashes
 * normalized away, matching the prerendered canonicals), so a shared deep
 * link resolves to itself rather than the homepage.
 *
 * Posts pass `article` — the hook then MAINTAINS the article:* metas and the
 * BlogPosting JSON-LD (script#post-jsonld) that scripts/prerender.ts bakes
 * into the static HTML, so the rendered DOM matches the served head on the
 * post's own URL (Google's rendered index sees the structured data) and
 * client-side navigation to another post rewrites rather than strips it.
 * Routes without `article` get og:type reset to 'website' and the article
 * artifacts removed.
 *
 * `noindex` (the 404 page) injects a runtime robots meta and removes the
 * canonical — scoped with data-rt so it never touches the TEMP launch
 * noindex baked into index.html.
 *
 * Crawlers and JS-less scrapers never run this hook — they read the per-route
 * static head baked into dist/<route>/index.html by scripts/prerender.ts at
 * build time, which shares seo/ogImageForPath so the two stay in lockstep.
 */
export function usePageMeta({
  title,
  description,
  image,
  noindex = false,
  article,
}: {
  title?: string
  description?: string
  image?: string
  noindex?: boolean
  article?: { publishedTime: string }
}) {
  const { pathname } = useLocation()
  const publishedTime = article?.publishedTime

  useEffect(() => {
    document.title = title ? `${title} · ${seo.titleSuffix}` : seo.defaultTitle
    const desc = description ?? seo.defaultDescription
    // normalize trailing slashes so /work/ never self-canonicalizes against
    // the prerendered /work canonical (og.ts does the same for card lookup)
    const clean = pathname.replace(/\/+$/, '') || '/'
    const url = clean === '/' ? `${seo.origin}/` : `${seo.origin}${clean}`
    const img = `${seo.origin}${image ?? ogImageForPath(clean)}`

    setMeta('name', 'description', desc)
    setMeta('property', 'og:title', document.title)
    setMeta('property', 'og:description', desc)
    setMeta('property', 'og:image', img)
    setMeta('property', 'og:image:alt', ogAltForTitle(title))
    setMeta('name', 'twitter:title', document.title)
    setMeta('name', 'twitter:description', desc)
    setMeta('name', 'twitter:image', img)
    setMeta('property', 'og:type', publishedTime ? 'article' : 'website')

    if (noindex) {
      // runtime-scoped robots meta (data-rt): the 404 must never be indexed,
      // and a soft-404 must not claim a canonical URL
      let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"][data-rt]')
      if (!robots) {
        robots = document.createElement('meta')
        robots.setAttribute('name', 'robots')
        robots.setAttribute('data-rt', '')
        document.head.appendChild(robots)
      }
      robots.setAttribute('content', 'noindex')
      document.head.querySelector('link[rel="canonical"]')?.remove()
    } else {
      document.head.querySelector('meta[name="robots"][data-rt]')?.remove()
      setMeta('property', 'og:url', url)
      setCanonical(url)
    }

    if (publishedTime) {
      // maintain (don't strip) the article head the prerender ships, so the
      // hydrated DOM on a post URL still carries its structured data
      setMeta('property', 'article:published_time', publishedTime)
      setMeta('property', 'article:author', 'Nathan Gupta')
      const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: title,
        description: desc,
        datePublished: publishedTime,
        author: { '@type': 'Person', name: 'Nathan Gupta', url: seo.origin },
        image: img,
        mainEntityOfPage: url,
      }
      let script = document.getElementById('post-jsonld') as HTMLScriptElement | null
      if (!script) {
        script = document.createElement('script')
        script.type = 'application/ld+json'
        script.id = 'post-jsonld'
        document.head.appendChild(script)
      }
      script.textContent = JSON.stringify(jsonLd)
    } else {
      document.head
        .querySelectorAll('meta[property^="article:"], script#post-jsonld')
        .forEach((el) => el.remove())
    }
  }, [title, description, image, pathname, noindex, publishedTime])
}
