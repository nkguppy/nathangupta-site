import { ArrowUpRight } from 'lucide-react'
import { caseStudies, links, testimonials, workMeta, type CaseStudy } from '@/data/site'
import { usePageMeta } from '@/hooks/usePageMeta'
import { useSmoothScroll } from '@/components/site/SmoothScroll'
import { Reveal, RevealGroup } from '@/components/primitives/Reveal'
import { TiltCard } from '@/components/primitives/TiltCard'
import { PageHeader } from '@/components/primitives/PageHeader'
import { CaseCover } from '@/components/site/CaseCard'
import { cn } from '@/lib/utils'

function CasePanel({ study, reverse }: { study: CaseStudy; reverse: boolean }) {
  // RevealGroup instead of one monolithic Reveal: the cover, kicker, title and
  // body arrive as staggered beats — the same entrance grammar as home.
  return (
    <RevealGroup>
      <article className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
        <div data-reveal-item className={cn(reverse && 'lg:order-2')}>
          <TiltCard
            max={4}
            className="group/case relative overflow-hidden rounded-[16px] border border-border shadow-[var(--shadow-lift)]"
          >
            <CaseCover study={study} className="aspect-[4/3]" />
          </TiltCard>
        </div>

        <div className={cn(reverse && 'lg:order-1')}>
          <div
            data-reveal-item
            className="flex flex-wrap items-center gap-3 font-mono text-[0.66rem] uppercase tracking-[0.16em] text-foreground/70"
          >
            <span className="text-primary">{study.kind}</span>
            <span aria-hidden>·</span>
            <span>{study.period}</span>
            {study.confidential ? (
              <span className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-foreground/70">
                Under NDA
              </span>
            ) : null}
          </div>

          <h2
            data-reveal-item
            className="mt-3 font-display text-[clamp(1.6rem,3vw,2.3rem)] font-semibold leading-[1.1] tracking-[-0.02em]"
          >
            {study.name}
          </h2>
          <p data-reveal-item className="mt-4 text-[1.05rem] leading-relaxed text-foreground/75">
            {study.detail}
          </p>

          <p data-reveal-item className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-foreground/70">
            Role — <span className="text-foreground/80">{study.role}</span>
          </p>
          <ul data-reveal-item className="mt-4 space-y-2.5">
            {study.contributions.map((c) => (
              <li key={c} className="flex gap-3 text-[0.98rem] leading-relaxed text-foreground/75">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-primary" />
                {c}
              </li>
            ))}
          </ul>

          <ul data-reveal-item className="mt-6 flex flex-wrap gap-2">
            {study.tags.map((t) => (
              <li
                key={t}
                className="rounded-full border border-border bg-secondary/50 px-3 py-1 font-mono text-[0.72rem] tracking-tight text-foreground/65"
              >
                {t}
              </li>
            ))}
          </ul>

          {study.outcome ? (
            <p className="mt-7 text-[0.95rem] leading-relaxed text-foreground/75">
              <span className="font-mono text-[0.68rem] uppercase tracking-[0.16em] text-primary">
                What it changed —{' '}
              </span>
              {study.outcome}
            </p>
          ) : null}

          {study.href ? (
            <a
              href={study.href}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor-hover
              className="mt-7 inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-brand-bright"
            >
              View project
              <ArrowUpRight className="size-4" />
            </a>
          ) : null}
        </div>
      </article>
    </RevealGroup>
  )
}

export function WorkPage() {
  usePageMeta({ title: 'Work', description: workMeta.intro })
  const { scrollTo } = useSmoothScroll()
  return (
    <>
      <PageHeader eyebrow={workMeta.eyebrow} title={workMeta.heading} intro={workMeta.intro} />
      <div className="section py-16 sm:py-20">
        <div className="space-y-20 sm:space-y-28">
          {caseStudies.map((study, i) => (
            <CasePanel key={study.slug} study={study} reverse={i % 2 === 1} />
          ))}
        </div>

        {testimonials.length > 0 ? (
          <div className="mt-20 grid gap-4 sm:mt-28 sm:grid-cols-2">
            {testimonials.map((t) => (
              <Reveal key={t.quote.slice(0, 32)}>
                <figure className="h-full rounded-[16px] border border-border bg-card/50 p-6">
                  <blockquote className="font-display text-lg leading-relaxed tracking-[-0.01em] text-foreground/90">
                    “{t.quote}”
                  </blockquote>
                  <figcaption className="mt-4 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-foreground/65">
                    {t.attribution}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        ) : null}

        <Reveal className="mt-20 border-t border-border pt-10 sm:mt-28">
          <p className="text-[0.98rem] leading-relaxed text-foreground/70">
            This is what I can share publicly.{' '}
            <a
              href={links.awa}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor-hover
              className="ulink font-medium text-primary"
            >
              See my full profile on AWA
            </a>
            , or{' '}
            <button
              type="button"
              data-cursor-hover
              onClick={() => scrollTo('#contact')}
              className="ulink font-medium text-primary"
            >
              get in touch
            </button>{' '}
            to talk through the rest.
          </p>
        </Reveal>
      </div>
    </>
  )
}
