import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { PrismaService } from '../common/prisma/prisma.service';

@Injectable()
export class AttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('grading') private readonly gradingQueue: Queue,
  ) {}

  async findOne(attemptId: string, orgId: string) {
    const attempt = await this.prisma.attempt.findFirst({
      where: { id: attemptId, test: { orgId } },
      include: {
        student: { select: { name: true, email: true, rollNumber: true } },
        answers: { select: { questionId: true, response: true, timeTaken: true, isCorrect: true, marksAwarded: true } },
        test: { select: { title: true, timeLimitMinutes: true } },
      },
    });
    if (!attempt) throw new NotFoundException('Attempt not found');
    return attempt;
  }

  async listAttempts(orgId: string, testId?: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const where = testId
      ? { test: { orgId }, testId }
      : { test: { orgId } };

    const [data, total] = await Promise.all([
      this.prisma.attempt.findMany({
        where,
        skip,
        take: limit,
        orderBy: { startedAt: 'desc' },
        include: {
          student: { select: { name: true, email: true, rollNumber: true } },
          test: { select: { title: true } },
        },
      }),
      this.prisma.attempt.count({ where }),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async queueGrading(attemptId: string) {
    await this.gradingQueue.add('grade-attempt', { attemptId }, { attempts: 3, backoff: 5000 });
  }
}
