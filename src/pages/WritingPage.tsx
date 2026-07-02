import { useRef, useState } from 'react'
import { posts, writingMeta, writingTopics, type Post, type WritingTopic } from '@/data/site'
import { usePageMeta } from '@/hooks/usePageMeta'
import { flushSync } from 'react-dom'
import { Flip, gsap } from '@/lib/gsap'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { PageHeader } from '@/components/primitives/PageHeader'
import { PostCard } from '@/components/site/PostCard'
import { cn } from '@/lib/utils'

type KindFilter = 'All' | Post['kind']
type TopicFilter = 'All' | WritingTopic

const kindFilters: { label: string; value: KindFilter }[] = [
  { label: 'All', value: 'All' },
  { label: 'Notes', value: 'note' },
  { label: 'Essays', value: 'essay' },
]

function Pills<T extends string>({
  label,
  options,
  active,
  onPick,
  ariaLabel,
}: {
  label: string
  options: { label: string; value: T }[]
  active: T
  onPick: (v: T) => void
  ariaLabel: string
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="mr-1 font-mono text-[0.66rem] uppercase tracking-[0.16em] text-foreground/70">
        {label}
      </span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={ariaLabel}>
        {options.map((o) => {
          const isActive = o.value === active
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onPick(o.value)}
              aria-pressed={isActive}
              className={cn(
                'rounded-full border px-4 py-2 text-sm font-medium transition-[transform,background-color,color,border-color] duration-200 ease-[var(--ease-quart)] active:scale-95',
                isActive
                  ? 'border-primary bg-primary text-primary-foreground shadow-[var(--shadow-soft)]'
                  : 'border-border bg-card text-foreground/75 hover:border-primary/40 hover:text-foreground',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Filters persist in the URL (?kind=&topic=) via replaceState — shareable and
 *  navigation-proof, without triggering a router navigation (which would
 *  scroll to top through ScrollManager). */
function filtersFromUrl(): { kind: KindFilter; topic: TopicFilter } {
  if (typeof window === 'undefined') return { kind: 'All', topic: 'All' }
  const q = new URLSearchParams(window.location.search)
  const k = q.get('kind')
  const t = q.get('topic')
  return {
    kind: k === 'note' || k === 'essay' ? k : 'All',
    topic: t && (writingTopics as readonly string[]).includes(t) ? (t as TopicFilter) : 'All',
  }
}

function writeFiltersToUrl(kind: KindFilter, topic: TopicFilter) {
  const q = new URLSearchParams(window.location.search)
  if (kind === 'All') q.delete('kind')
  else q.set('kind', kind)
  if (topic === 'All') q.delete('topic')
  else q.set('topic', topic)
  const qs = q.toString()
  window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname)
}

export function WritingPage() {
  usePageMeta({ title: 'Writing', description: writingMeta.intro })
  const [{ kind, topic }, setFilters] = useState(filtersFromUrl)
  const gridRef = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  const topicOptions: { label: string; value: TopicFilter }[] = [
    { label: 'All', value: 'All' },
    ...writingTopics.map((t) => ({ label: t, value: t as TopicFilter })),
  ]

  const matches = (p: Post) =>
    (kind === 'All' || p.kind === kind) && (topic === 'All' || p.topic === topic)

  // FLIP the grid on filter change: surviving cards GLIDE to their new slots
  // while only entering/leaving cards fade — the old approach blinked every
  // visible card to opacity 0 and teleported the survivors. flushSync gives
  // Flip the post-change layout to diff against. Reduced motion snaps.
  const applyFilters = (next: { kind: KindFilter; topic: TopicFilter }) => {
    writeFiltersToUrl(next.kind, next.topic)
    const grid = gridRef.current
    if (reduced || !grid) {
      setFilters(next)
      return
    }
    const cards = grid.querySelectorAll<HTMLElement>('[data-post]')
    const state = Flip.getState(cards)
    flushSync(() => setFilters(next))
    Flip.from(state, {
      duration: 0.45,
      ease: 'power3.inOut',
      absolute: true,
      onEnter: (els) =>
        gsap.fromTo(els, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out' }),
      onLeave: (els) => gsap.to(els, { opacity: 0, duration: 0.25 }),
    })
  }

  const visibleCount = posts.filter(matches).length
  const anyVisible = visibleCount > 0

  return (
    <>
      <PageHeader eyebrow={writingMeta.eyebrow} title={writingMeta.heading} intro={writingMeta.intro} />

      <div className="section py-12 sm:py-16">
        <div className="mb-10 flex flex-col gap-4">
          <Pills
            label="Type"
            options={kindFilters}
            active={kind}
            onPick={(v) => applyFilters({ kind: v, topic })}
            ariaLabel="Filter writing by type"
          />
          <Pills
            label="Topic"
            options={topicOptions}
            active={topic}
            onPick={(v) => applyFilters({ kind, topic: v })}
            ariaLabel="Filter writing by topic"
          />
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {visibleCount} {visibleCount === 1 ? 'piece' : 'pieces'} shown
        </p>

        <div ref={gridRef} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => {
            const visible = matches(post)
            const featured = Boolean(post.featured)
            return (
              <div
                key={post.slug}
                data-post
                style={{ display: visible ? '' : 'none' }}
                className={cn('h-full', featured && visible && 'sm:col-span-2')}
              >
                <PostCard post={post} featured={featured} />
              </div>
            )
          })}
        </div>

        {!anyVisible ? (
          <p className="py-16 text-center text-foreground/70">
            Nothing here yet under that filter. More writing is on the way.
          </p>
        ) : null}

        {/* follow loop — the reader who scrolled the whole grid is the one
            worth offering a way to come back */}
        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-border pt-8 sm:flex-row sm:items-center">
          <p className="text-sm text-foreground/65">New essays land here first.</p>
          <p className="font-mono text-[0.68rem] uppercase tracking-[0.16em] text-foreground/70">
            <a className="text-primary transition-colors hover:text-primary/75" href="/feed.xml">
              RSS
            </a>
            <span className="mx-2">·</span>
            <a
              className="text-primary transition-colors hover:text-primary/75"
              href="https://substack.com/@nathankrishgupta"
              target="_blank"
              rel="noreferrer"
            >
              Substack
            </a>
            <span className="mx-2">·</span>
            <a
              className="text-primary transition-colors hover:text-primary/75"
              href="https://www.linkedin.com/in/nathan-gupta-9136b5169/"
              target="_blank"
              rel="noreferrer"
            >
              LinkedIn
            </a>
          </p>
        </div>
      </div>
    </>
  )
}
