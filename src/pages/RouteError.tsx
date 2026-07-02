import { useRouteError } from 'react-router-dom'
import { profile } from '@/data/site'

/**
 * Branded route-level error screen — react-router's last-resort errorElement.
 * Deliberately self-contained (no Shell, no nav, no motion machinery): if
 * rendering ended up here, the less it depends on the better. Stale-deploy
 * chunk failures never reach this — router.tsx's loadOnce() reloads once
 * first — so this screen means a real render error.
 */
export function RouteError() {
  const error = useRouteError()
  if (import.meta.env.DEV) console.error(error)
  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-foreground/60">
        Something broke
      </p>
      <h1 className="mt-5 max-w-[18ch] font-display text-[clamp(2rem,6vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.02em]">
        This page hit an error it couldn't recover from.
      </h1>
      <p className="mt-5 max-w-md leading-relaxed text-foreground/70">
        A reload usually fixes it. If it keeps happening, tell me —{' '}
        <a className="text-primary underline underline-offset-4" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
        .
      </p>
      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-full border border-border px-5 py-2.5 font-mono text-xs uppercase tracking-[0.16em] transition-colors hover:border-primary hover:text-primary"
        >
          Reload
        </button>
        <a
          href="/"
          className="rounded-full border border-border px-5 py-2.5 font-mono text-xs uppercase tracking-[0.16em] transition-colors hover:border-primary hover:text-primary"
        >
          Home
        </a>
      </div>
    </main>
  )
}
