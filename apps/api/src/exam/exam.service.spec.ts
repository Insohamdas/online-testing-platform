import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import type { Queue } from 'bull';
import type { PrismaService } from '../common/prisma/prisma.service';
import { AttemptStatus, InstituteStatus, QuestionType } from '../generated/prisma';
import { ExamService } from './exam.service';

describe('ExamService', () => {
  let service: ExamService;
  let testFindFirst: jest.Mock;
  let testFindUnique: jest.Mock;
  let studentFindFirst: jest.Mock;
  let studentCreate: jest.Mock;
  let attemptFindFirst: jest.Mock;
  let attemptCount: jest.Mock;
  let attemptCreate: jest.Mock;
  let attemptUpdate: jest.Mock;
  let answerFindMany: jest.Mock;
  let answerUpsert: jest.Mock;
  let jwtSign: jest.Mock;
  let queueAdd: jest.Mock;

  beforeEach(() => {
    testFindFirst = jest.fn();
    testFindUnique = jest.fn();
    studentFindFirst = jest.fn();
    studentCreate = jest.fn();
    attemptFindFirst = jest.fn();
    attemptCount = jest.fn();
    attemptCreate = jest.fn();
    attemptUpdate = jest.fn();
    answerFindMany = jest.fn();
    answerUpsert = jest.fn();
    jwtSign = jest.fn().mockReturnValue('signed-session-token');
    queueAdd = jest.fn().mockResolvedValue(undefined);

    const prismaMock = {
      test: { findFirst: testFindFirst, findUnique: testFindUnique },
      student: { findFirst: studentFindFirst, create: studentCreate },
      attempt: {
        findFirst: attemptFindFirst,
        count: attemptCount,
        create: attemptCreate,
        update: attemptUpdate,
      },
      answer: { findMany: answerFindMany, upsert: answerUpsert },
    } as unknown as PrismaService;

    const jwtMock = { sign: jwtSign } as unknown as JwtService;
    const queueMock = { add: queueAdd } as unknown as Queue;

    service = new ExamService(prismaMock, jwtMock, queueMock);
  });

  describe('getTestByAccessCode', () => {
    it('throws NotFoundException when test is missing or unpublished', async () => {
      testFindFirst.mockResolvedValueOnce(null);

      await expect(service.getTestByAccessCode('NOPE1234')).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when organization is not ACTIVE', async () => {
      testFindFirst.mockResolvedValueOnce({
        id: 'test-1',
        org: { status: InstituteStatus.SUSPENDED },
      });

      await expect(service.getTestByAccessCode('CODE1234')).rejects.toThrow(ForbiddenException);
    });

    it('throws BadRequestException when exam window has ended', async () => {
      testFindFirst.mockResolvedValueOnce({
        id: 'test-1',
        startTime: null,
        endTime: new Date(Date.now() - 60_000),
        org: { status: InstituteStatus.ACTIVE },
      });

      await expect(service.getTestByAccessCode('CODE1234')).rejects.toThrow(BadRequestException);
    });

    it('returns sanitized public metadata when test is active', async () => {
      testFindFirst.mockResolvedValueOnce({
        id: 'test-1',
        title: 'Algorithms Quiz',
        description: 'Basics',
        instructions: 'Read carefully',
        timeLimitMinutes: 30,
        studentFields: null,
        startTime: null,
        endTime: null,
        org: {
          name: 'Examora Academy',
          logoUrl: null,
          brandingConfig: { primaryColor: '#6d28d9' },
          status: InstituteStatus.ACTIVE,
        },
      });

      const info = await service.getTestByAccessCode('CODE1234');

      expect(info).toEqual({
        id: 'test-1',
        title: 'Algorithms Quiz',
        description: 'Basics',
        instructions: 'Read carefully',
        timeLimitMinutes: 30,
        studentFields: null,
        organization: {
          name: 'Examora Academy',
          logoUrl: null,
          branding: { primaryColor: '#6d28d9' },
        },
      });
    });
  });

  describe('registerAndStart', () => {
    const baseTest = {
      id: 'test-1',
      title: 'Math Test',
      instructions: null,
      timeLimitMinutes: 60,
      shuffleQuestions: false,
      shuffleOptions: false,
      maxAttempts: 1,
      startTime: null,
      endTime: null,
      org: { id: 'org-1', status: InstituteStatus.ACTIVE },
      sections: [
        {
          id: 'sec-1',
          title: 'Part A',
          questions: [
            {
              id: 'q-1',
              type: QuestionType.MCQ,
              content: { text: '1 + 2 = ?' },
              options: [
                { id: 'opt-1', text: '2', isCorrect: false },
                { id: 'opt-2', text: '3', isCorrect: true },
              ],
              marks: 2,
              order: 1,
              mediaUrls: [],
            },
          ],
        },
      ],
    };

    it('resumes an IN_PROGRESS attempt even when maxAttempts is 1', async () => {
      testFindFirst.mockResolvedValueOnce(baseTest);
      studentFindFirst.mockResolvedValueOnce({ id: 'stu-1' });
      attemptFindFirst.mockResolvedValueOnce({
        id: 'attempt-1',
        startedAt: new Date(Date.now() - 120_000),
      });
      answerFindMany.mockResolvedValueOnce([{ questionId: 'q-1', response: 'opt-2' }]);

      const session = await service.registerAndStart('test-1', {
        name: 'Grace Hopper',
        email: 'grace@example.com',
      });

      expect(attemptCreate).not.toHaveBeenCalled();
      expect(attemptCount).not.toHaveBeenCalled();
      expect(session.sessionToken).toBe('signed-session-token');
      expect(session.savedAnswers).toEqual({ 'q-1': 'opt-2' });
      expect(session.questions[0].options).toEqual([
        { id: 'opt-1', text: '2' },
        { id: 'opt-2', text: '3' },
      ]);
    });

    it('throws BadRequestException when maxAttempts has been exhausted', async () => {
      testFindFirst.mockResolvedValueOnce(baseTest);
      studentFindFirst.mockResolvedValueOnce({ id: 'stu-1' });
      attemptFindFirst.mockResolvedValueOnce(null);
      attemptCount.mockResolvedValueOnce(1);

      await expect(
        service.registerAndStart('test-1', {
          name: 'Grace Hopper',
          email: 'grace@example.com',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('saveAnswer & submitAttempt', () => {
    const session = {
      studentId: 'stu-1',
      attemptId: 'attempt-1',
      testId: 'test-1',
      orgId: 'org-1',
    };

    it('throws BadRequestException when time limit is exceeded while saving answer', async () => {
      attemptFindFirst.mockResolvedValueOnce({
        id: 'attempt-1',
        startedAt: new Date(Date.now() - 70 * 60_000),
      });
      testFindUnique.mockResolvedValueOnce({ timeLimitMinutes: 60 });

      await expect(
        service.saveAnswer(session, { questionId: 'q-1', answer: 'opt-1' }),
      ).rejects.toThrow(BadRequestException);
      expect(answerUpsert).not.toHaveBeenCalled();
    });

    it('marks attempt SUBMITTED and enqueues grading job', async () => {
      attemptFindFirst.mockResolvedValueOnce({
        id: 'attempt-1',
        status: AttemptStatus.IN_PROGRESS,
      });
      attemptUpdate.mockResolvedValueOnce({ id: 'attempt-1', status: AttemptStatus.SUBMITTED });

      const result = await service.submitAttempt(session);

      expect(attemptUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'attempt-1' },
          data: expect.objectContaining({ status: AttemptStatus.SUBMITTED }) as unknown,
        }),
      );
      expect(queueAdd).toHaveBeenCalledWith('grade-attempt', { attemptId: 'attempt-1' });
      expect(result).toEqual({
        message: 'Test submitted successfully',
        attemptId: 'attempt-1',
      });
    });
  });
});

