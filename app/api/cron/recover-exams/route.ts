import { NextRequest, NextResponse } from 'next/server'
import { prismaUnfiltered } from '@/lib/prisma/client'
import { createAuditLog, AuditAction } from '@/lib/audit/logger'
import { transitionExamSession } from '@/lib/internal-exam/state-machine'
import { env } from '@/lib/env'

function isAuthorized(request: NextRequest): boolean {
  const expected = env.CRON_SECRET
  const authorization = request.headers.get('authorization')
  return Boolean(expected) && authorization === `Bearer ${expected}`
}

async function processRecoveryJobs() {
  const now = new Date()

  // Find expired IN_PROGRESS sessions that haven't been recovered
  const expiredSessions = await prismaUnfiltered.internalExamSession.findMany({
    where: {
      status: 'IN_PROGRESS',
      expiresAt: { lte: now },
      submittedAt: null,
    },
    include: {
      answers: { include: { question: true } },
      bank: { select: { id: true, name: true } },
      student: { select: { id: true, profile: { select: { firstName: true, lastName: true } } } },
    },
  })

  let recovered = 0
  for (const session of expiredSessions) {
    // Calculate score
    let score = 0
    let totalPoints = 0
    for (const answer of session.answers) {
      totalPoints += answer.question.points
      if (answer.selectedAnswer && answer.selectedAnswer === answer.question.correctAnswer) {
        score += answer.question.points
      }
    }

    const percentage = totalPoints > 0 ? (score / totalPoints) * 100 : 0
    const rules = await prismaUnfiltered.internalExamRuleOverride.findUnique({
      where: { bankId: session.bankId },
    })
    const passMarkPct = rules?.passMarkPct ?? 75
    const passed = percentage >= passMarkPct

    await transitionExamSession(
      session.id,
      'TIMED_OUT',
      session.student.id,
      'Auto-submitted by recovery cron: session expired',
      { autoSubmitted: true, score, totalPoints, percentage, passed }
    )

    const studentName = [session.student.profile?.firstName, session.student.profile?.lastName]
      .filter(Boolean).join(' ') || `student ${session.student.id}`

    await createAuditLog({
      action: AuditAction.EXAM_SESSION_SUBMITTED,
      userId: session.student.id,
      entity: 'InternalExamSession',
      entityId: session.id,
      description: `Auto-submitted expired exam session for ${studentName}`,
      details: {
        bankId: session.bankId,
        bankName: session.bank.name,
        score,
        totalPoints,
        percentage,
        passed,
        autoSubmitted: true,
        reason: 'expired',
      },
    })

    recovered++
  }

  return { recovered, scannedAt: now.toISOString() }
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const result = await processRecoveryJobs()
    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    console.error('Exam recovery processing failed', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Retain GET for backward compatibility
export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const result = await processRecoveryJobs()
    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    console.error('Exam recovery processing failed', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
