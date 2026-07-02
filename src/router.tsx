import { createBrowserRouter } from 'react-router-dom'
import { Shell } from '@/components/site/Shell'
import { Home } from '@/pages/Home'
import { RouteError } from '@/pages/RouteError'

/**
 * Chunk loader with stale-deploy self-healing. Netlify deploys are atomic, so
 * a tab left open across a deploy holds references to hashed chunks that no
 * longer exist — its next navigation would throw. One sessionStorage-guarded
 * reload picks up the new HTML invisibly; a second failure is a real error
 * and surfaces through errorElement.
 */
async function loadOnce<T>(load: () => Promise<T>): Promise<T> {
  const KEY = 'ng-chunk-reload'
  try {
    const mod = await load()
    sessionStorage.removeItem(KEY)
    return mod
  } catch (err) {
    if (!sessionStorage.getItem(KEY)) {
      sessionStorage.setItem(KEY, '1')
      window.location.reload()
      return new Promise<never>(() => {})
    }
    throw err
  }
}

// Hoisted import thunks: the router lazies AND the idle prefetch share them,
// so a prefetched chunk is already in the module cache when navigation asks.
const pages = {
  work: () => import('@/pages/WorkPage'),
  writing: () => import('@/pages/WritingPage'),
  post: () => import('@/pages/WritingPostPage'),
  about: () => import('@/pages/AboutPage'),
  notFound: () => import('@/pages/NotFound'),
}

/** Warm the four page chunks (a few KB gz each) once the main thread is idle
 *  after first paint — navigation then feels instant even on slow networks.
 *  Failures are ignored; loadOnce() covers the real navigation. */
export function prefetchRoutes() {
  const warm = () => {
    Object.values(pages).forEach((load) => {
      load().catch(() => {})
    })
  }
  if (typeof window.requestIdleCallback === 'function')
    window.requestIdleCallback(warm, { timeout: 4000 })
  else window.setTimeout(warm, 2500)
}

// Home is eager — it's the landing and owns first paint (hero, background, the
// neural sphere). The secondary pages use react-router's route-level `lazy`, so
// each is its own chunk loaded on navigation; the router holds the transition
// until the chunk resolves rather than flashing a fallback.
export const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      {
        path: 'work',
        lazy: async () => ({ Component: (await loadOnce(pages.work)).WorkPage }),
      },
      {
        path: 'writing',
        lazy: async () => ({ Component: (await loadOnce(pages.writing)).WritingPage }),
      },
      {
        path: 'writing/:slug',
        lazy: async () => ({ Component: (await loadOnce(pages.post)).WritingPostPage }),
      },
      {
        path: 'about',
        lazy: async () => ({ Component: (await loadOnce(pages.about)).AboutPage }),
      },
      {
        path: '*',
        handle: { hideContact: true },
        lazy: async () => ({ Component: (await loadOnce(pages.notFound)).NotFound }),
      },
    ],
  },
])
