import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

@Injectable()
export class GradingService {
  constructor(private readonly prisma: PrismaService) {}

  async getResult(attemptId: string, orgId: string) {
    const attempt = await this.prisma.attempt.findFirst({
      where: { id: attemptId, test: { orgId } },
      include: {
        student: { select: { name: true, email: true, rollNumber: true } },
        answers: {
          include: {
            question: {
              select: {
                type: true,
                content: true,
                explanation: true,
                marks: true,
                negativeMarks: true,
                order: true,
              },
            },
          },
          orderBy: { question: { order: 'asc' } },
        },
        test: { select: { title: true, passingScore: true, sections: { select: { title: true, order: true } } } },
      },
    });
    if (!attempt) throw new NotFoundException('Attempt not found');
    return attempt;
  }

  async manualGradeAnswer(
    answerId: string,
    isCorrect: boolean,
    marksAwarded: number,
    _feedback?: string,
  ) {
    const answer = await this.prisma.answer.findUnique({ where: { id: answerId } });
    if (!answer) throw new NotFoundException('Answer not found');
    return this.prisma.answer.update({
      where: { id: answerId },
      data: { isCorrect, marksAwarded, gradedAt: new Date() },
    });
  }
}
