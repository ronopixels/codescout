import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user's organization
    const member = await prisma.organizationMember.findFirst({
      where: {
        userId,
        status: 'active',
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    if (!member) {
      return NextResponse.json({ checks: [] })
    }

    // Get recent security checks for the organization
    const checks = await prisma.securityCheck.findMany({
      where: {
        organizationId: member.organizationId,
      },
      include: {
        repository: {
          select: {
            name: true,
            fullName: true,
          },
        },
        pullRequest: {
          select: {
            number: true,
            title: true,
            url: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 10, // Get last 10 checks
    })

    // Transform the data for the frontend
    const transformedChecks = checks.map((check) => ({
      id: check.id,
      repository: check.repository.fullName,
      type: check.scanType === 'pr_scan' ? 'Pull Request' : 'Manual Scan',
      prNumber: check.pullRequest?.number,
      prTitle: check.pullRequest?.title,
      prUrl: check.pullRequest?.url,
      status: check.status,
      issuesFound: check.issuesFound,
      severityCounts: check.severityCounts || {},
      createdAt: check.createdAt.toISOString(),
      completedAt: check.completedAt?.toISOString(),
    }))

    return NextResponse.json({ checks: transformedChecks })
  } catch (error) {
    console.error('Error fetching security checks:', error)
    return NextResponse.json({ error: 'Failed to fetch security checks' }, { status: 500 })
  }
}
