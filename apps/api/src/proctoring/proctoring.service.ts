import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

const SEVERITY_WEIGHTS: Record<string, number> = {
  tab_switch: 10,
  fullscreen_exit: 10,
  copy_attempt: 5,
  right_click: 3,
  keyboard_shortcut: 3,
  paste_attempt: 5,
  window_blur: 5,
  multiple_faces: 30,
  no_face_detected: 30,
  vpn_detected: 40,
  multiple_devices: 40,
};

@Injectable()
export class ProctoringService {
  constructor(private readonly prisma: PrismaService) {}

  async getEvents(attemptId: string, orgId: string) {
    const attempt = await this.prisma.attempt.findFirst({
      where: { id: attemptId, test: { orgId } },
    });
    if (!attempt) throw new NotFoundException('Attempt not found');
    return this.prisma.proctorEvent.findMany({
      where: { attemptId },
      orderBy: { timestamp: 'asc' },
    });
  }

  async getRiskScore(attemptId: string): Promise<{
    total: number;
    breakdown: Record<string, number>;
    level: string;
  }> {
    const events = await this.prisma.proctorEvent.findMany({ where: { attemptId } });
    const breakdown: Record<string, number> = {};

    let total = 0;
    for (const event of events) {
      const weight = SEVERITY_WEIGHTS[event.type] ?? 5;
      breakdown[event.type] = (breakdown[event.type] ?? 0) + weight;
      total += weight;
    }

    const capped = Math.min(total, 100);
    const level =
      capped >= 70 ? 'critical' : capped >= 40 ? 'high' : capped >= 20 ? 'medium' : 'low';

    return { total: capped, breakdown, level };
  }

  async getFlaggedAttempts(orgId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.attempt.findMany({
        where: { test: { orgId }, events: { some: {} } },
        skip,
        take: limit,
        include: {
          student: { select: { email: true, name: true } },
          test: { select: { title: true } },
          _count: { select: { events: true } },
        },
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.attempt.count({ where: { test: { orgId }, events: { some: {} } } }),
    ]);

    const dataWithRisk = await Promise.all(
      data.map(async (attempt) => {
        const risk = await this.getRiskScore(attempt.id);
        return { ...attempt, riskScore: risk };
      }),
    );

    return { data: dataWithRisk, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
