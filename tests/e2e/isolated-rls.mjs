// Local fixture for portal reads and actor-scoped audit inserts.
// Prisma db push does not create roles or policies. Never run this on a shared cluster.
import pg from 'pg'
import assert from 'node:assert/strict'

const db = new pg.Client({
  connectionString:
    'postgresql://academy_e2e:local-only@127.0.0.1:55482/academy_e2e?sslmode=disable',
})
await db.connect()
try {
  await db.query('BEGIN')
  await db.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
        CREATE ROLE app_user NOLOGIN NOSUPERUSER NOBYPASSRLS;
      END IF;
    END $$;
    GRANT app_user TO academy_e2e;
    GRANT USAGE ON SCHEMA public TO app_user;
    GRANT SELECT ON courses, course_categories, exams, exam_components, exam_events, exam_sittings,
      study_pathways_relational TO app_user;
  `)
  const actor = "current_setting('aerojet.user_id', true)"
  const policies = {
    users: `id = ${actor}`,
    messages: `"senderId" = ${actor} OR "recipientId" = ${actor}`,
    full_time_enrollments: `"studentId" = ${actor}`,
    tuition_bookings: `"studentId" = ${actor}`,
    student_license_targets: `"studentProfileId" IN (SELECT id FROM student_profiles WHERE "userId" = ${actor})`,
    wallet_transactions: `"walletId" IN (SELECT id FROM wallets WHERE "userId" = ${actor})`,
  }
  for (const table of [
    'student_profiles',
    'wallets',
    'exam_bookings',
    'exam_results',
    'exam_attendance',
    'exam_sitting_assignments',
    'attendance_records',
    'audit_logs',
    'enrollments',
    'exam_bundles',
    'grades',
    'notifications',
    'payments',
    'pool_memberships',
  ]) {
    policies[table] = `"userId" = ${actor}`
  }
  for (const [table, predicate] of Object.entries(policies)) {
    await db.query(`
      GRANT SELECT ON ${table} TO app_user;
      ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;
      DROP POLICY IF EXISTS isolated_student_read ON ${table};
      CREATE POLICY isolated_student_read ON ${table} FOR SELECT TO app_user
        USING (${predicate});
    `)
  }
  await db.query(`
    GRANT INSERT ON audit_logs TO app_user;
    DROP POLICY IF EXISTS isolated_actor_insert ON audit_logs;
    CREATE POLICY isolated_actor_insert ON audit_logs FOR INSERT TO app_user
      WITH CHECK ("userId" = ${actor});
  `)
  const {
    rows: [student],
  } = await db.query("SELECT id FROM users WHERE email = 'student@test.aerojet.academy'")
  await db.query('SET LOCAL ROLE app_user')
  await db.query("SELECT set_config('aerojet.user_role', 'STUDENT', true)")
  await db.query("SELECT set_config('aerojet.user_id', $1, true)", [student.id])
  assert.deepEqual((await db.query('SELECT "userId" FROM student_profiles')).rows, [
    { userId: student.id },
  ])
  assert.deepEqual((await db.query('SELECT id FROM users')).rows, [{ id: student.id }])
  await db.query('SAVEPOINT verify_insert')
  const insert = `INSERT INTO audit_logs (id, "userId", action) VALUES (gen_random_uuid(), $1, 'fixture') RETURNING id`
  assert.equal((await db.query(insert, [student.id])).rowCount, 1)
  await assert.rejects(db.query(insert, ['other-user']), { code: '42501' })
  await db.query('ROLLBACK TO SAVEPOINT verify_insert')
  await db.query("SELECT set_config('aerojet.user_id', 'no-such-student', true)")
  for (const table of Object.keys(policies)) {
    assert.equal((await db.query(`SELECT 1 FROM ${table} LIMIT 1`)).rowCount, 0, table)
  }
  await db.query('COMMIT')
} finally {
  await db.end()
}
