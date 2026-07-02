import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { heroSocials, parseSpans, posts, profile, type Block } from '@/data/site'
import { formatDate } from '@/lib/format'
import { usePageMeta } from '@/hooks/usePageMeta'
import { Reveal } from '@/components/primitives/Reveal'
import { LazyImage } from '@/components/primitives/LazyImage'
import { Badge } from '@/components/ui/badge'

/** "New essays land here first" — RSS + the two places his readers actually
 *  follow. Shared by the post footer; WritingPage carries its own copy. */
function FollowStrip() {
  const follow = (label: string) => heroSocials.find((s) => s.label === label)?.href
  const linkCls = 'text-primary transition-colors hover:text-primary/75'
  return (
    <p className="font-mono text-[0.65rem] uppercase tracking-[0.14em] leading-relaxed text-foreground/70">
      New essays land here first
      <span className="mx-2">·</span>
      <a className={linkCls} href="/feed.xml">
        RSS
      </a>
      <span className="mx-2">·</span>
      <a className={linkCls} href={follow('Substack')} target="_blank" rel="noreferrer">
        Substack
      </a>
      <span className="mx-2">·</span>
      <a className={linkCls} href={follow('LinkedIn')} target="_blank" rel="noreferrer">
        LinkedIn
      </a>
    </p>
  )
}

/** Inline spans — markdown-lite links and emphasis from site.ts's parser, so
 *  essay text can cite sources without HTML in the data file. */
function Spans({ text }: { text: string }) {
  return (
    <>
      {parseSpans(text).map((s, i) =>
        s.href ? (
          <a
            key={i}
            href={s.href}
            target={s.href.startsWith('/') ? undefined : '_blank'}
            rel={s.href.startsWith('/') ? undefined : 'noreferrer'}
            className="text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:decoration-primary"
          >
            {s.text}
          </a>
        ) : s.em ? (
          <em key={i}>{s.text}</em>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  )
}

function BlockView({ block, first }: { block: Block; first: boolean }) {
  if (block.kind === 'h2') {
    return (
      <h2 className="mt-12 font-display text-[1.7rem] font-semibold leading-snug tracking-[-0.01em]">
        {block.text}
      </h2>
    )
  }
  if (block.kind === 'quote') {
    return (
      <blockquote className="my-10 border-l-2 border-primary/50 pl-6 font-display text-[1.45rem] font-medium leading-snug tracking-[-0.01em] text-foreground/90">
        <Spans text={block.text} />
      </blockquote>
    )
  }
  return (
    <p
      className={
        first
          ? 'mt-8 text-[1.13rem] leading-[1.78] text-foreground/85 [&::first-letter]:float-left [&::first-letter]:mr-3 [&::first-letter]:mt-1 [&::first-letter]:font-display [&::first-letter]:text-[3.4rem] [&::first-letter]:font-semibold [&::first-letter]:leading-[0.78] [&::first-letter]:text-primary'
          : 'mt-6 text-[1.13rem] leading-[1.78] text-foreground/85'
      }
    >
      <Spans text={block.text} />
    </p>
  )
}

export function WritingPostPage() {
  const { slug } = useParams()
  const index = posts.findIndex((p) => p.slug === slug)
  const post = index >= 0 ? posts[index] : undefined

  // Hooks must run unconditionally; pass safe values when the post is missing.
  usePageMeta({
    title: post?.title,
    description: post?.dek,
    article: post ? { publishedTime: post.date } : undefined,
  })

  // Unknown slug → the canonical 404 (which also hides the contact band), so
  // every not-found experience on the site is identical.
  if (!post) return <Navigate to="/404" replace />

  // posts is newest-first, so the older piece sits at the higher index. Map
  // "Previous" → the older post (published before this one) and "Next" → the
  // newer post, so the arrows follow the natural reading-by-date direction.
  const prev = posts[index + 1]
  const next = posts[index - 1]

  return (
    <article className="section pt-32 pb-16 sm:pt-40">
      <div className="mx-auto max-w-[44rem]">
        <Link
          to="/writing"
          viewTransition
          data-cursor-hover
          className="group inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-foreground/70 transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-3.5 transition-transform duration-300 ease-[var(--ease-quart)] group-hover:-translate-x-1" />
          All writing
        </Link>

        <Reveal className="mt-8">
          <div className="flex flex-wrap items-center gap-3">
            {/* the topic chip closes the loop: it opens the filtered index */}
            <Link to={`/writing?topic=${encodeURIComponent(post.topic)}`} viewTransition data-cursor-hover>
              <Badge className="bg-primary/12 text-primary transition-colors hover:bg-primary/20">
                {post.topic}
              </Badge>
            </Link>
            <span className="font-mono text-[0.72rem] uppercase tracking-[0.16em] text-foreground/70">
              {post.kind} · <time dateTime={post.date}>{formatDate(post.date)}</time> ·{' '}
              {post.readingTime}
            </span>
          </div>
          <h1 className="mt-5 font-display text-[clamp(2.1rem,5vw,3.4rem)] font-semibold leading-[1.08] tracking-[-0.025em]">
            {post.title}
          </h1>
          <p className="mt-5 text-[1.2rem] leading-relaxed text-foreground/70">{post.dek}</p>
        </Reveal>
      </div>

      <Reveal y={28} className="mx-auto mt-10 max-w-[52rem]">
        {/* the arriving end of the PostCard shared-element cover morph */}
        <div style={{ viewTransitionName: 'post-cover' }}>
          <LazyImage
            src={post.cover}
            alt=""
            lqip={post.lqip}
            aspect="16 / 8"
            eager
            className="rounded-[16px] border border-border shadow-[var(--shadow-lift)]"
          />
        </div>
      </Reveal>

      <div className="mx-auto mt-4 max-w-[44rem]">
        {post.body.map((block, i) => (
          <BlockView key={i} block={block} first={i === 0} />
        ))}

        <div className="rule mt-14" />

        {post.sources && post.sources.length > 0 ? (
          <aside className="mt-8">
            <h2 className="font-mono text-[0.68rem] uppercase tracking-[0.16em] text-foreground/70">
              Sources &amp; further reading
            </h2>
            <ul className="mt-3 space-y-1.5">
              {post.sources.map((s) => (
                <li key={s.href} className="text-sm leading-relaxed text-foreground/70">
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noreferrer"
                    className="ulink text-foreground/80"
                  >
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        ) : null}

        {/* author card + follow loop — the highest-intent moment on the site
            deserves more than a bare byline */}
        <div className="mt-6 flex flex-col gap-5 rounded-[16px] border border-border bg-card/50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/about" viewTransition data-cursor-hover className="group flex items-center gap-4">
            <img
              src="/headshot-sm.webp"
              alt=""
              width={44}
              height={44}
              loading="lazy"
              className="size-11 rounded-full border border-border object-cover"
            />
            <span>
              <span className="block font-display text-base font-semibold tracking-[-0.01em] transition-colors group-hover:text-primary">
                {profile.name}
              </span>
              <span className="mt-0.5 block font-mono text-[0.65rem] uppercase tracking-[0.14em] text-foreground/70">
                Cognitive Neuroscientist at AWA
              </span>
            </span>
          </Link>
          <FollowStrip />
        </div>

        {(prev || next) && (
          <nav
            aria-label="More writing"
            className="mt-10 grid gap-3 sm:grid-cols-2"
          >
            {prev ? (
              <Link
                to={`/writing/${prev.slug}`}
                viewTransition
                data-cursor-hover
                className="group rounded-[16px] border border-border bg-card/50 p-5 transition-[transform,border-color,box-shadow] duration-300 ease-[var(--ease-quart)] hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[var(--shadow-soft)]"
              >
                <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-foreground/70">
                  ← Previous
                </span>
                <span className="mt-2 block font-display text-lg font-semibold leading-snug tracking-[-0.01em] group-hover:text-primary">
                  {prev.title}
                </span>
              </Link>
            ) : (
              <span className="hidden sm:block" />
            )}
            {next ? (
              <Link
                to={`/writing/${next.slug}`}
                viewTransition
                data-cursor-hover
                className="group rounded-[16px] border border-border bg-card/50 p-5 text-right transition-[transform,border-color,box-shadow] duration-300 ease-[var(--ease-quart)] hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[var(--shadow-soft)]"
              >
                <span className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-foreground/70">
                  Next →
                </span>
                <span className="mt-2 block font-display text-lg font-semibold leading-snug tracking-[-0.01em] group-hover:text-primary">
                  {next.title}
                </span>
              </Link>
            ) : null}
          </nav>
        )}
      </div>
    </article>
  )
}
