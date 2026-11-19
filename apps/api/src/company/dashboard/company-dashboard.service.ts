import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { InstituteStatus, AttemptStatus } from '../../generated/prisma';

@Injectable()
export class CompanyDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get overall company dashboard statistics
   */
  async getOverview() {
    const [
      totalInstitutes,
      activeInstitutes,
      suspendedInstitutes,
      totalTeachers,
      totalTests,
      totalStudents,
      totalAttempts,
      recentInstitutes,
    ] = await Promise.all([
      this.prisma.organization.count(),
      this.prisma.organization.count({ where: { status: InstituteStatus.ACTIVE } }),
      this.prisma.organization.count({ where: { status: InstituteStatus.SUSPENDED } }),
      this.prisma.user.count({ where: { isActive: true } }),
      this.prisma.test.count({ where: { isDeleted: false } }),
      this.prisma.student.count(),
      this.prisma.attempt.count({ where: { status: AttemptStatus.GRADED } }),
      this.prisma.organization.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          name: true,
          status: true,
          createdAt: true,
          _count: { select: { users: true, tests: true } },
        },
      }),
    ]);

    return {
      institutes: {
        total: totalInstitutes,
        active: activeInstitutes,
        suspended: suspendedInstitutes,
        pending: totalInstitutes - activeInstitutes - suspendedInstitutes,
      },
      users: {
        totalTeachers,
        totalStudents,
      },
      tests: {
        total: totalTests,
        totalAttempts,
      },
      recentInstitutes: recentInstitutes.map((inst) => ({
        id: inst.id,
        name: inst.name,
        status: inst.status,
        createdAt: inst.createdAt,
        teacherCount: inst._count.users,
        testCount: inst._count.tests,
      })),
    };
  }

  /**
   * Get activity trends over time
   */
  async getActivityTrends(days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const [attempts, newInstitutes] = await Promise.all([
      this.prisma.attempt.groupBy({
        by: ['startedAt'],
        where: {
          startedAt: { gte: startDate },
        },
        _count: true,
      }),
      this.prisma.organization.groupBy({
        by: ['createdAt'],
        where: {
          createdAt: { gte: startDate },
        },
        _count: true,
      }),
    ]);

    // Group by date
    const attemptsPerDay = this.groupByDate(
      attempts.map((a) => ({ date: a.startedAt, count: a._count })),
      days,
    );
    const institutesPerDay = this.groupByDate(
      newInstitutes.map((i) => ({ date: i.createdAt, count: i._count })),
      days,
    );

    return {
      attemptsPerDay,
      institutesPerDay,
    };
  }

  /**
   * Get institutes nearing expiration
   */
  async getExpiringInstitutes(daysUntilExpiry = 30) {
    const expiryThreshold = new Date();
    expiryThreshold.setDate(expiryThreshold.getDate() + daysUntilExpiry);

    const institutes = await this.prisma.organization.findMany({
      where: {
        planExpiresAt: {
          lte: expiryThreshold,
          gte: new Date(),
        },
        status: InstituteStatus.ACTIVE,
      },
      orderBy: { planExpiresAt: 'asc' },
      select: {
        id: true,
        name: true,
        planExpiresAt: true,
        _count: { select: { users: true, tests: true } },
      },
    });

    return institutes.map((inst) => ({
      id: inst.id,
      name: inst.name,
      expiresAt: inst.planExpiresAt,
      daysRemaining: inst.planExpiresAt
        ? Math.ceil((inst.planExpiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null,
      teacherCount: inst._count.users,
      testCount: inst._count.tests,
    }));
  }

  /**
   * Get top institutes by various metrics
   */
  async getTopInstitutes(metric: 'tests' | 'students' | 'attempts' = 'tests', limit = 10) {
    const institutes = await this.prisma.organization.findMany({
      where: { status: InstituteStatus.ACTIVE },
      include: {
        _count: {
          select: { tests: true, students: true },
        },
      },
    });

    // Get attempt counts per institute
    const attemptCounts = await this.prisma.attempt.groupBy({
      by: ['testId'],
      _count: true,
    });

    const testToOrg = await this.prisma.test.findMany({
      select: { id: true, orgId: true },
    });

    const attemptsByOrg = new Map<string, number>();
    for (const ac of attemptCounts) {
      const test = testToOrg.find((t) => t.id === ac.testId);
      if (test) {
        attemptsByOrg.set(test.orgId, (attemptsByOrg.get(test.orgId) ?? 0) + ac._count);
      }
    }

    const ranked = institutes
      .map((inst) => ({
        id: inst.id,
        name: inst.name,
        testCount: inst._count.tests,
        studentCount: inst._count.students,
        attemptCount: attemptsByOrg.get(inst.id) ?? 0,
      }))
      .sort((a, b) => {
        switch (metric) {
          case 'tests':
            return b.testCount - a.testCount;
          case 'students':
            return b.studentCount - a.studentCount;
          case 'attempts':
            return b.attemptCount - a.attemptCount;
          default:
            return 0;
        }
      })
      .slice(0, limit);

    return ranked;
  }

  /**
   * Get recent audit logs
   */
  async getRecentAuditLogs(limit = 50) {
    const logs = await this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        companyAdmin: { select: { name: true, email: true } },
        performedBy: { select: { email: true, profile: true } },
      },
    });

    return logs.map((log) => ({
      id: log.id,
      action: log.action,
      entity: log.entity,
      entityId: log.entityId,
      metadata: log.metadata,
      createdAt: log.createdAt,
      performedBy: log.companyAdmin
        ? { type: 'company_admin', name: log.companyAdmin.name, email: log.companyAdmin.email }
        : log.performedBy
          ? {
              type: 'user',
              name: (log.performedBy.profile as { firstName?: string; lastName?: string } | null)?.firstName ?? log.performedBy.email,
              email: log.performedBy.email,
            }
          : null,
    }));
  }

  private groupByDate(
    items: Array<{ date: Date; count: number }>,
    days: number,
  ): Array<{ date: string; count: number }> {
    const result = new Map<string, number>();
    const now = new Date();

    // Initialize all dates with 0
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      result.set(d.toISOString().split('T')[0]!, 0);
    }

    // Fill in actual counts
    for (const item of items) {
      const dateStr = item.date.toISOString().split('T')[0]!;
      if (result.has(dateStr)) {
        result.set(dateStr, (result.get(dateStr) ?? 0) + item.count);
      }
    }

    return Array.from(result.entries()).map(([date, count]) => ({ date, count }));
  }
}
