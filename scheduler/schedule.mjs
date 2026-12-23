const hourly = {
  0: ['expire-bundles'],
  1: ['check-events'],
  2: ['check-pools'],
  3: ['payment-deadlines'],
  4: ['backup', 'bek-rotation', 'exam-reconciliation'],
  5: ['cleanup-abandoned-accounts'],
  6: ['renewal-reminders'],
  8: ['scheduled-reports'],
  9: ['milestone-reminders'],
  10: ['send-reminders'],
  11: ['aptitude-reminders'],
  12: ['interview-reminders'],
  13: ['modular-deadlines'],
}

export function dailyJobs(date) {
  const hour = date.getUTCHours()
  if (hour === 4 && date.getUTCMinutes() === 30) return ['supabase-mirror']
  if (date.getUTCMinutes() !== 0) return []
  const jobs = [...(hourly[hour] ?? [])]
  if (hour === 0 && date.getUTCDate() === 1) jobs.push('cleanup-audit-logs')
  if (date.getUTCDay() === 1) {
    if (hour === 3) jobs.push('gdpr-retention')
    if (hour === 4) jobs.push('sync-check')
  }
  return jobs
}

// Keep one row per job. Reject duplicates and stale deliveries atomically.
export function claim(sql, job, slot) {
  sql.exec('CREATE TABLE IF NOT EXISTS claims (job TEXT PRIMARY KEY, slot INTEGER NOT NULL)')
  return sql.exec(
    'INSERT INTO claims VALUES (?, ?) ON CONFLICT(job) DO UPDATE SET slot=excluded.slot WHERE excluded.slot > claims.slot RETURNING slot',
    job, slot,
  ).toArray().length === 1
}

export async function dispatch(time, env, claims) {
  const slot = Math.floor(time / 300000) * 300000
  const failed = []
  async function run(job, method) {
    try {
      if (!(await claims.claim(job, slot))) return
      const response = await env.APP.fetch('https://aerojet-academy.com/api/cron/' + job, {
        method,
        redirect: 'manual',
        headers: { Authorization: 'Bearer ' + env.CRON_SECRET },
      })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const body = await response.json()
      if (body.success === false || body.ok === false || body.error) throw new Error('Job failed')
      console.info({ job, slot, status: 'completed' })
    } catch {
      failed.push(job)
      console.error({ job, slot, status: 'check before replay' })
    }
  }
  async function exams() {
    if (env.EXAMS_ENABLED !== 'true') return
    await run('exam-timeout', 'POST')
    await run('recover-exams', 'POST')
  }
  const daily = env.DAILY_ENABLED === 'true' ? dailyJobs(new Date(slot)) : []
  await Promise.all([exams(), ...daily.map(job => run(job, 'GET'))])
  if (failed.length) throw new Error('Cron failures: ' + failed.join(', '))
}
