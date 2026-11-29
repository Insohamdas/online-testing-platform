import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { PrismaService } from '../common/prisma/prisma.service';
import { AttemptStatus, InstituteStatus, Prisma } from '../generated/prisma';
import type { RegisterStudentDto, SaveAnswerDto, SubmitAttemptDto, SaveEventDto } from './dto/exam.dto';

interface StudentSession {
  studentId: string;
  attemptId: string;
  testId: string;
  orgId: string;
}

@Injectable()
export class ExamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @InjectQueue('grading') private readonly gradingQueue: Queue,
  ) {}

  /**
   * Get test info by access code (public endpoint)
   */
  async getTestByAccessCode(accessCode: string) {
    const test = await this.prisma.test.findFirst({
      where: {
        OR: [{ accessCode }, { id: accessCode }],
        isPublished: true,
        isDeleted: false,
      },
      include: {
        org: {
          select: {
            name: true,
            logoUrl: true,
            brandingConfig: true,
            status: true,
          },
        },
      },
    });

    if (!test) {
      throw new NotFoundException('Test not found or not published');
    }

    // Check if institute is active
    if (test.org.status !== InstituteStatus.ACTIVE) {
      throw new ForbiddenException('This test is currently unavailable');
    }

    // Check time window
    const now = new Date();
    if (test.startTime && now < test.startTime) {
      throw new BadRequestException('Test has not started yet');
    }
    if (test.endTime && now > test.endTime) {
      throw new BadRequestException('Test has ended');
    }

    return {
      id: test.id,
      title: test.title,
      description: test.description,
      instructions: test.instructions,
      timeLimitMinutes: test.timeLimitMinutes,
      studentFields: test.studentFields,
      organization: {
        name: test.org.name,
        logoUrl: test.org.logoUrl,
        branding: test.org.brandingConfig,
      },
    };
  }

  /**
   * Register a student and start an attempt
   */
  async registerAndStart(accessCode: string, dto: RegisterStudentDto) {
    const test = await this.prisma.test.findFirst({
      where: {
        OR: [{ accessCode }, { id: accessCode }],
        isPublished: true,
        isDeleted: false,
      },
      include: {
        org: { select: { id: true, status: true } },
        sections: {
          orderBy: { order: 'asc' },
          include: {
            questions: {
              orderBy: { order: 'asc' },
              select: {
                id: true,
                type: true,
                content: true,
                options: true,
                marks: true,
                order: true,
                mediaUrls: true,
              },
            },
          },
        },
      },
    });

    if (!test) {
      throw new NotFoundException('Test not found');
    }

    if (test.org.status !== InstituteStatus.ACTIVE) {
      throw new ForbiddenException('This test is currently unavailable');
    }

    // Check time window
    const now = new Date();
    if (test.startTime && now < test.startTime) {
      throw new BadRequestException('Test has not started yet');
    }
    if (test.endTime && now > test.endTime) {
      throw new BadRequestException('Test has ended');
    }

    // Find or create student
    let student = await this.prisma.student.findFirst({
      where: {
        orgId: test.org.id,
        email: dto.email.toLowerCase(),
      },
    });

    if (!student) {
      student = await this.prisma.student.create({
        data: {
          orgId: test.org.id,
          name: dto.name,
          email: dto.email.toLowerCase(),
          rollNumber: dto.rollNumber,
          phone: dto.phone,
          metadata: dto.customFields as Prisma.InputJsonValue,
        },
      });
    }

    // Check for in-progress attempt first so refreshing resumes cleanly
    const inProgressAttempt = await this.prisma.attempt.findFirst({
      where: {
        testId: test.id,
        studentId: student.id,
        status: AttemptStatus.IN_PROGRESS,
      },
    });

    let attempt: { id: string; startedAt: Date };

    if (inProgressAttempt) {
      // Resume existing attempt
      attempt = inProgressAttempt;
    } else {
      const existingAttempts = await this.prisma.attempt.count({
        where: {
          testId: test.id,
          studentId: student.id,
        },
      });

      if (existingAttempts >= test.maxAttempts) {
        throw new BadRequestException(
          `Maximum attempts (${test.maxAttempts}) reached for this test`,
        );
      }

      // Create new attempt
      attempt = await this.prisma.attempt.create({
        data: {
          testId: test.id,
          studentId: student.id,
          status: AttemptStatus.IN_PROGRESS,
          startedAt: new Date(),
        },
      });
    }

    // Generate session token
    const sessionPayload: StudentSession = {
      studentId: student.id,
      attemptId: attempt.id,
      testId: test.id,
      orgId: test.org.id,
    };
    const sessionToken = this.jwtService.sign(sessionPayload);

    // Calculate time remaining
    let timeRemaining: number | null = null;
    if (test.timeLimitMinutes) {
      const elapsed = Math.floor((now.getTime() - attempt.startedAt.getTime()) / 1000);
      timeRemaining = Math.max(0, test.timeLimitMinutes * 60 - elapsed);
    }

    // Build questions (without correct answers)
    const questions = test.sections.flatMap((section) =>
      section.questions.map((q) => ({
        id: q.id,
        sectionId: section.id,
        sectionTitle: section.title,
        type: q.type,
        content: q.content,
        options: Array.isArray(q.options)
          ? (q.options as { id?: string; text?: string }[]).map((opt, idx) => ({
              id: opt?.id ?? `o${idx + 1}`,
              text: opt?.text ?? '',
            }))
          : q.options,
        marks: q.marks,
        order: q.order,
        mediaUrls: q.mediaUrls,
      })),
    );

    // Get existing answers
    const existingAnswers = await this.prisma.answer.findMany({
      where: { attemptId: attempt.id },
      select: { questionId: true, response: true },
    });

    const answersMap = Object.fromEntries(
      existingAnswers.map((a) => [a.questionId, a.response]),
    );

    return {
      sessionToken,
      attempt: {
        id: attempt.id,
        startedAt: attempt.startedAt,
        timeRemaining,
      },
      test: {
        id: test.id,
        title: test.title,
        instructions: test.instructions,
        timeLimitMinutes: test.timeLimitMinutes,
        shuffleQuestions: test.shuffleQuestions,
        shuffleOptions: test.shuffleOptions,
      },
      questions: test.shuffleQuestions ? this.shuffle(questions) : questions,
      savedAnswers: answersMap,
    };
  }

  /**
   * Save an answer (requires session token)
   */
  async saveAnswer(session: StudentSession, dto: SaveAnswerDto) {
    // Validate attempt is still in progress
    const attempt = await this.prisma.attempt.findFirst({
      where: {
        id: session.attemptId,
        studentId: session.studentId,
        status: AttemptStatus.IN_PROGRESS,
      },
    });

    if (!attempt) {
      throw new ForbiddenException('Attempt not found or already completed');
    }

    // Check time limit
    const test = await this.prisma.test.findUnique({
      where: { id: session.testId },
      select: { timeLimitMinutes: true },
    });

    if (test?.timeLimitMinutes) {
      const elapsed = (Date.now() - attempt.startedAt.getTime()) / 1000 / 60;
      if (elapsed > test.timeLimitMinutes) {
        throw new BadRequestException('Time limit exceeded');
      }
    }

    // Upsert answer
    await this.prisma.answer.upsert({
      where: {
        attemptId_questionId: {
          attemptId: session.attemptId,
          questionId: dto.questionId,
        },
      },
      update: {
        response: dto.answer as never,
        timeTaken: dto.timeTaken,
      },
      create: {
        attemptId: session.attemptId,
        questionId: dto.questionId,
        response: dto.answer as never,
        timeTaken: dto.timeTaken,
      },
    });

    return { saved: true };
  }

  /**
   * Submit the attempt (requires session token)
   */
  async submitAttempt(session: StudentSession, _dto?: SubmitAttemptDto) {
    const attempt = await this.prisma.attempt.findFirst({
      where: {
        id: session.attemptId,
        studentId: session.studentId,
        status: AttemptStatus.IN_PROGRESS,
      },
    });

    if (!attempt) {
      throw new ForbiddenException('Attempt not found or already completed');
    }

    // Update attempt status
    await this.prisma.attempt.update({
      where: { id: session.attemptId },
      data: {
        status: AttemptStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });

    // Queue for grading
    await this.gradingQueue.add('grade-attempt', { attemptId: session.attemptId });

    return {
      message: 'Test submitted successfully',
      attemptId: session.attemptId,
    };
  }

  /**
   * Save a proctoring event (requires session token)
   */
  async saveEvent(session: StudentSession, dto: SaveEventDto) {
    const attempt = await this.prisma.attempt.findFirst({
      where: {
        id: session.attemptId,
        studentId: session.studentId,
      },
    });

    if (!attempt) {
      throw new ForbiddenException('Attempt not found');
    }

    await this.prisma.proctorEvent.create({
      data: {
        attemptId: session.attemptId,
        type: dto.type,
        data: dto.data as never,
      },
    });

    return { saved: true };
  }

  /**
   * Get attempt status (for checking if grading is complete)
   */
  async getAttemptStatus(session: StudentSession) {
    const attempt = await this.prisma.attempt.findFirst({
      where: {
        id: session.attemptId,
        studentId: session.studentId,
      },
      include: {
        test: {
          select: { showResultToStudent: true, passingScore: true },
        },
      },
    });

    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }

    const result: {
      status: AttemptStatus;
      submittedAt: Date | null;
      totalScore?: number;
      percentage?: number;
      passed?: boolean;
    } = {
      status: attempt.status,
      submittedAt: attempt.submittedAt,
    };

    // Only return results if test allows it and grading is complete
    if (attempt.test.showResultToStudent && attempt.status === AttemptStatus.GRADED) {
      result.totalScore = attempt.totalScore ?? undefined;
      result.percentage = attempt.percentage ?? undefined;
      result.passed = attempt.passed ?? undefined;
    }

    return result;
  }

  /**
   * Validate session token and return session data
   */
  validateSession(token: string): StudentSession {
    try {
      return this.jwtService.verify<StudentSession>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }

  /**
   * Shuffle an array (Fisher-Yates)
   */
  private shuffle<T>(array: T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}
