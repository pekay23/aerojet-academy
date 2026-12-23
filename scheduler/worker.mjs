import { DurableObject } from 'cloudflare:workers'
import { dispatch, claim } from './schedule.mjs'

export class JobClaims extends DurableObject {
  claim(job, slot) {
    return claim(this.ctx.storage.sql, job, slot)
  }
}

export default {
  async scheduled(event, env) {
    if (env.DAILY_ENABLED !== 'true' && env.EXAMS_ENABLED !== 'true') return
    if (!env.CRON_SECRET?.trim()) throw new Error('Missing CRON_SECRET')
    const claims = env.CLAIMS.getByName('academy')
    await dispatch(event.scheduledTime, env, claims)
  },
}
