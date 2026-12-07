// Your daily data (checks + gym sets).
// Every change goes to the phone (localStorage) and to the database (/api/days → Upstash Redis on Vercel)
// right away. Changes made while a save is on its way go in the next request, just after it.
// If the database cannot be reached, it tries again every 5 seconds.
import { useCallback, useEffect, useRef, useState } from 'react'

const LS_KEY = 'planner-days-v1'
const API = '/api/days'
const RETRY_EVERY = 5000

const lsRead = () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {} } catch { return {} } }
const lsWrite = o => { try { localStorage.setItem(LS_KEY, JSON.stringify(o)); return true } catch { return false } }
const newer = (a, b) => (a?.updated || 0) > (b?.updated || 0)
export const emptyDay = date => ({ date, checks: {}, gym: {}, updated: 0 })

export function useDays() {
  const [days, setDays] = useState(lsRead)
  // local: no database · pending: changed, about to be saved · saving · saved · offline: will retry
  const [status, setStatus] = useState('local')
  const latest = useRef(days)
  const dirty = useRef(new Set()) // dates changed here and not yet in the database
  const db = useRef('unknown')    // unknown | yes | none (the server has no database)
  const busy = useRef(false)

  const commit = useCallback(all => { latest.current = all; lsWrite(all); setDays(all) }, [])
  // take every day the database has a newer copy of
  const takeNewer = useCallback(remote => {
    const all = { ...latest.current }; let changed = false
    for (const [k, d] of Object.entries(remote || {})) if (newer(d, all[k])) { all[k] = d; changed = true }
    if (changed) commit(all)
  }, [commit])

  // read the database: take what is newer there, mark what is newer here to be sent
  const pull = useCallback(async () => {
    try {
      const r = await fetch(API, { cache: 'no-store' })
      if ([404, 503].includes(r.status) || !(r.headers.get('content-type') || '').includes('json')) {
        db.current = 'none'; setStatus('local'); return
      }
      if (!r.ok) throw new Error(r.status)
      const { days: remote = {} } = await r.json()
      db.current = 'yes'
      takeNewer(remote)
      for (const [k, d] of Object.entries(latest.current)) if (newer(d, remote[k])) dirty.current.add(k)
      setStatus(dirty.current.size ? 'pending' : 'saved')
    } catch { if (db.current !== 'none') setStatus('offline') }
  }, [takeNewer])

  // send the changed days; keep going until nothing is left
  const save = useCallback(async (leaving = false) => {
    if (busy.current || !dirty.current.size || db.current === 'none') return
    busy.current = true
    try {
      if (db.current !== 'yes') { await pull(); if (db.current !== 'yes') return }
      while (dirty.current.size) {
        const sent = {}
        for (const k of dirty.current) if (latest.current[k]) sent[k] = latest.current[k]
        dirty.current.clear()
        setStatus('saving')
        try {
          const body = JSON.stringify({ days: sent })
          const r = await fetch(API, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body,
            keepalive: leaving && body.length < 60000, // lets the request finish after the page closes
          })
          if (!r.ok) throw new Error(r.status)
          const { days: stored } = await r.json()
          takeNewer(stored) // another device may have saved a newer copy of the same day
          setStatus(dirty.current.size ? 'pending' : 'saved')
        } catch {
          for (const k of Object.keys(sent)) dirty.current.add(k)
          setStatus('offline') // the timer below tries again
          return
        }
      }
    } finally { busy.current = false }
  }, [pull, takeNewer])

  useEffect(() => {
    pull()
    const timer = setInterval(save, RETRY_EVERY) // does nothing when everything is saved
    const onVisible = () => (document.visibilityState === 'hidden' ? save(true) : pull())
    const onLeave = () => save(true)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pagehide', onLeave)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pagehide', onLeave)
    }
  }, [pull, save])

  const changed = useCallback(dates => {
    dates.forEach(d => dirty.current.add(d))
    if (db.current === 'yes') setStatus('pending')
    save()
  }, [save])

  const updateDay = useCallback((date, change) => {
    const prev = latest.current, cur = prev[date] || emptyDay(date)
    const next = { ...change(structuredClone(cur)), date, updated: Date.now() }
    commit({ ...prev, [date]: next })
    changed([date])
  }, [commit, changed])

  return { days, status, updateDay }
}
