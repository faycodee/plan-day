import { useEffect, useState } from 'react'
import { iso } from './schedule.js'

// The clock, kept fresh. A phone freezes the app while it is in the background, so when you
// come back the page would still show the old time. This updates it at once when the app is
// back in front, and every minute while it is open.
// read(now) picks what you need (the minute, the day…); the page only re-renders when that changes.
// Give it a function made outside the component (like minuteNow or dayNow).
export function useClock(read) {
  const [value, setValue] = useState(() => read(new Date()))
  useEffect(() => {
    let timer
    const tick = () => {
      setValue(read(new Date()))
      clearTimeout(timer)
      timer = setTimeout(tick, 60e3 - (Date.now() % 60e3) + 50) // just after the next minute starts
    }
    const back = () => document.visibilityState === 'visible' && tick()
    tick()
    document.addEventListener('visibilitychange', back)
    window.addEventListener('focus', back)
    window.addEventListener('pageshow', back) // the page came back from the browser's cache
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('focus', back)
      window.removeEventListener('pageshow', back)
    }
  }, [read])
  return value
}

export const minuteNow = d => Math.floor(d.getTime() / 60e3) // minutes since 1970: new Date(m * 60e3) gives the time back
export const dayNow = d => iso(d)                              // today as YYYY-MM-DD
