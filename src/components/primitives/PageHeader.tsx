import { type ReactNode } from 'react'
import { Reveal } from '@/components/primitives/Reveal'
import { useSplitReveal } from '@/hooks/useSplitReveal'

type PageHeaderProps = {
  eyebrow?: string
  title: ReactNode
  intro?: ReactNode
  children?: ReactNode
}

/**
 * Shared masthead for the dedicated pages (Work, Writing, About). Clears the
 * fixed nav and gives every page the same opening rhythm: a mono eyebrow, a
 * Fraunces display title, and an optional intro — so the pages read as one site.
 *
 * The title uses the same SplitText line-mask reveal as the home hero (2026-07
 * polish push: inner pages used to open as one flat slab while home got the
 * choreography) — eyebrow and intro stagger in around it.
 */
export function PageHeader({ eyebrow, title, intro, children }: PageHeaderProps) {
  const titleRef = useSplitReveal<HTMLHeadingElement>({ delay: 0.1, stagger: 0.1, duration: 0.9 })
  return (
    <header className="section pt-32 sm:pt-40">
      {eyebrow ? (
        <Reveal>
          <p className="eyebrow mb-5">{eyebrow}</p>
        </Reveal>
      ) : null}
      <h1
        ref={titleRef}
        className="max-w-[20ch] font-display text-[clamp(2.4rem,5.5vw,4rem)] font-semibold leading-[1.04] tracking-[-0.025em]"
      >
        {title}
      </h1>
      {intro ? (
        <Reveal delay={0.14}>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-foreground/70">{intro}</p>
        </Reveal>
      ) : null}
      {children ? <Reveal delay={0.2}>{children}</Reveal> : null}
    </header>
  )
}
