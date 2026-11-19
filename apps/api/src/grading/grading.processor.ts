import { Processor, Process } from '@nestjs/bull';
import type { Job } from 'bull';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AttemptStatus, QuestionType } from '../generated/prisma';
import { EventEmitter2 } from '@nestjs/event-emitter';

interface GradeAttemptJob {
  attemptId: string;
}

@Processor('grading')
export class GradingProcessor {
  private readonly logger = new Logger(GradingProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  @Process('grade-attempt')
  async handleGradeAttempt(job: Job<GradeAttemptJob>): Promise<void> {
    const { attemptId } = job.data;
    this.logger.log(`Grading attempt ${attemptId}`);

    const attempt = await this.prisma.attempt.findUnique({
      where: { id: attemptId },
      include: {
        answers: { include: { question: true } },
        test: { select: { passingScore: true, negativeMarking: true } },
      },
    });

    if (!attempt) {
      this.logger.warn(`Attempt ${attemptId} not found`);
      return;
    }

    await this.prisma.attempt.update({
      where: { id: attemptId },
      data: { status: AttemptStatus.GRADING },
    });

    let totalScore = 0;
    let maxScore = 0;
    let pendingManualGrade = false;

    const answerUpdates = await Promise.all(
      attempt.answers.map(async (answer) => {
        const { question } = answer;
        maxScore += question.marks;

        const manualTypes: QuestionType[] = [QuestionType.ESSAY, QuestionType.SHORT_ANSWER];
        const codingType: QuestionType = QuestionType.CODING;

        if (manualTypes.includes(question.type)) {
          pendingManualGrade = true;
          return { id: answer.id, isCorrect: null, marksAwarded: null };
        }

        if (question.type === codingType) {
          const result = await this.gradeCoding(answer.response, question.content, question.marks);
          return { id: answer.id, ...result };
        }

        const result = this.gradeAutomatic(
          answer.response,
          question.correctAnswer,
          question.type,
          question.marks,
          attempt.test.negativeMarking ? question.negativeMarks : 0,
        );
        return { id: answer.id, ...result };
      }),
    );

    // Update all answers
    for (const update of answerUpdates) {
      if (update.isCorrect !== undefined) {
        await this.prisma.answer.update({
          where: { id: update.id },
          data: {
            isCorrect: update.isCorrect,
            marksAwarded: update.marksAwarded,
            gradedAt: new Date(),
          },
        });
        if (update.marksAwarded) totalScore += update.marksAwarded;
      }
    }

    const maxAutoScore = maxScore - attempt.answers
      .filter(a => ([QuestionType.ESSAY, QuestionType.SHORT_ANSWER] as QuestionType[]).includes(a.question.type))
      .reduce((acc, a) => acc + a.question.marks, 0);

    const percentage = maxAutoScore > 0 ? (totalScore / maxScore) * 100 : 0;
    const passed =
      attempt.test.passingScore != null ? percentage >= attempt.test.passingScore : null;

    const finalStatus = pendingManualGrade ? AttemptStatus.GRADING : AttemptStatus.GRADED;

    await this.prisma.attempt.update({
      where: { id: attemptId },
      data: {
        status: finalStatus,
        totalScore,
        percentage: Math.round(percentage * 100) / 100,
        passed,
      },
    });

    // Emit WebSocket event for real-time results
    this.eventEmitter.emit('attempt.graded', {
      attemptId,
      studentId: attempt.studentId,
      totalScore,
      percentage,
      passed,
      status: finalStatus,
    });

    this.logger.log(`Attempt ${attemptId} graded. Score: ${totalScore}, Percentage: ${percentage.toFixed(1)}%`);
  }

  private gradeAutomatic(
    response: unknown,
    correctAnswer: unknown,
    type: QuestionType,
    marks: number,
    negativeMarks: number,
  ): { isCorrect: boolean; marksAwarded: number } {
    let isCorrect = false;

    if (type === QuestionType.MCQ) {
      // Response: option id string, correctAnswer: array of options with isCorrect
      const correct = (correctAnswer as Array<{ id: string; isCorrect: boolean }> | null) ?? [];
      const correctId = correct.find((o) => o.isCorrect)?.id;
      isCorrect = response === correctId;
    } else if (type === QuestionType.MSQ) {
      const correct = (correctAnswer as Array<{ id: string; isCorrect: boolean }> | null) ?? [];
      const correctIds = correct.filter((o) => o.isCorrect).map((o) => o.id).sort();
      const responseIds = Array.isArray(response) ? [...response as string[]].sort() : [];
      isCorrect = JSON.stringify(correctIds) === JSON.stringify(responseIds);
    } else if (type === QuestionType.TRUE_FALSE) {
      isCorrect = String(response) === String(correctAnswer);
    } else if (type === QuestionType.FILL_BLANK) {
      const correctAnswers = (correctAnswer as string[] | null) ?? [];
      const trimmedResponse = String(response ?? '').trim().toLowerCase();
      isCorrect = correctAnswers.some((a) => a.trim().toLowerCase() === trimmedResponse);
    } else if (type === QuestionType.DRAG_DROP) {
      isCorrect = JSON.stringify(response) === JSON.stringify(correctAnswer);
    }

    const marksAwarded = isCorrect ? marks : -negativeMarks;
    return { isCorrect, marksAwarded: Math.max(0, marksAwarded) };
  }

  private async gradeCoding(
    response: unknown,
    content: unknown,
    marks: number,
  ): Promise<{ isCorrect: boolean; marksAwarded: number }> {
    // In production: call Judge0 API or vm2 sandbox
    // For now: placeholder that gives 0 marks (requires manual review)
    this.logger.log('Coding question — requires Judge0 integration');
    return { isCorrect: false, marksAwarded: 0 };
  }
}
