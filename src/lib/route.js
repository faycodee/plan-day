// The pages: / (the day), /dashboard (your progress), /settings.
// Plain browser history (vercel.json sends every path to index.html), so back/forward and links work.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export const PAGES = [['/', 'الرئيسية', 'cal'], ['/dashboard', 'التطور', 'chart'], ['/settings', 'الإعدادات', 'gear']]
const known = p => (PAGES.some(([x]) => x === p) ? p : '/')

export function useRoute() {
  const [path, setPath] = useState(() => known(location.pathname))
  const now = useRef(path)
  const scroll = useRef({}) // where you were on each page, to come back to it

  useEffect(() => {
    if (location.pathname !== path) history.replaceState(null, '', path + location.search) // unknown path → /
    const back = () => { scroll.current[now.current] = scrollY; setPath(known(location.pathname)) }
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => { now.current = path; scrollTo(0, scroll.current[path] || 0) }, [path])

  const go = useCallback(p => {
    if (p === now.current) return scrollTo({ top: 0, behavior: 'smooth' }) // tap the page you are on: back to the top
    scroll.current[now.current] = scrollY
    history.pushState(null, '', p)
    setPath(p)
  }, [])
  return [path, go]
}
