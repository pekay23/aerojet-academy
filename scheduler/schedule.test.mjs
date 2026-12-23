import { test, expect } from 'bun:test'
import { Database } from 'bun:sqlite'
import { readdirSync } from 'node:fs'
import { claim, dailyJobs, dispatch } from './schedule.mjs'

test('all 19 schedules over a UTC week starting on Monday the first', () => {
  const actual = {}
  for (let minutes = 0; minutes < 7 * 1440; minutes += 5) {
    const date = new Date(Date.UTC(2026, 5, 1, 0, minutes))
    for (const job of dailyJobs(date)) (actual[job] ??= []).push(minutes)
  }
  const expected = {}
  for (const [job, minute] of Object.entries({
    'expire-bundles': 0, 'check-events': 60, 'check-pools': 120, 'payment-deadlines': 180,
    backup: 240, 'bek-rotation': 240, 'exam-reconciliation': 240, 'supabase-mirror': 270,
    'cleanup-abandoned-accounts': 300, 'renewal-reminders': 360, 'scheduled-reports': 480,
    'milestone-reminders': 540, 'send-reminders': 600, 'aptitude-reminders': 660,
    'interview-reminders': 720, 'modular-deadlines': 780,
  })) expected[job] = Array.from({ length: 7 }, (_, day) => day * 1440 + minute)
  expect(actual).toEqual({ ...expected, 'cleanup-audit-logs': [0], 'gdpr-retention': [180], 'sync-check': [240] })
  expect([...Object.keys(actual), 'exam-timeout', 'recover-exams'].sort())
    .toEqual(readdirSync(new URL('../app/api/cron', import.meta.url)).sort())
})

test('gated service calls, duplicate and stale ticks, failures isolated', async () => {
  const db = new Database(':memory:')
  const sql = { exec(query, ...args) {
    const rows = db.query(query).all(...args)
    return { toArray: () => rows }
  } }
  const claims = { claim: (name, slot) => claim(sql, name, slot) }
  const calls = []
  const env = {
    CRON_SECRET: 'test',
    APP: { fetch(url, options) {
      calls.push([url, options.method, options.headers.Authorization, options.redirect])
      return Response.json({ success: !url.endsWith('/check-events') })
    } },
  }
  const time = Date.UTC(2026, 5, 1, 1)
  await dispatch(time, env, claims)
  expect(calls).toEqual([])
  env.EXAMS_ENABLED = 'true'
  await dispatch(time, env, claims)
  await dispatch(time + 300000, env, claims)
  await dispatch(time + 1000, env, claims)
  env.DAILY_ENABLED = 'true'
  await expect(dispatch(time, env, claims)).rejects.toThrow('check-events')
  await dispatch(time, env, claims)
  expect(calls).toEqual(['exam-timeout', 'recover-exams', 'exam-timeout', 'recover-exams', 'check-events']
    .map(job => ['https://aerojet-academy.com/api/cron/' + job, job === 'check-events' ? 'GET' : 'POST', 'Bearer test', 'manual']))
  db.close()
})
