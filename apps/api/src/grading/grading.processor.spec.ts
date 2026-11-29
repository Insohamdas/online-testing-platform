import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { Job } from 'bull';
import type { PrismaService } from '../common/prisma/prisma.service';
import { AttemptStatus, QuestionType } from '../generated/prisma';
import { GradingProcessor } from './grading.processor';

const makeJob = (attemptId: string) =>
  ({ data: { attemptId } }) as unknown as Job<{ attemptId: string }>;

describe('GradingProcessor', () => {
  let processor: GradingProcessor;
  let attemptFindUnique: jest.Mock;
  let attemptUpdate: jest.Mock;
  let answerUpdate: jest.Mock;
  let eventEmit: jest.Mock;

  beforeEach(() => {
    attemptFindUnique = jest.fn();
    attemptUpdate = jest.fn().mockResolvedValue({});
    answerUpdate = jest.fn().mockResolvedValue({});
    eventEmit = jest.fn();

    const prismaMock = {
      attempt: { findUnique: attemptFindUnique, update: attemptUpdate },
      answer: { update: answerUpdate },
    } as unknown as PrismaService;

    const emitterMock = { emit: eventEmit } as unknown as EventEmitter2;

    processor = new GradingProcessor(prismaMock, emitterMock);
  });

  it('returns early when attempt is not found', async () => {
    attemptFindUnique.mockResolvedValueOnce(null);

    await processor.handleGradeAttempt(makeJob('missing-attempt'));

    expect(attemptUpdate).not.toHaveBeenCalled();
    expect(eventEmit).not.toHaveBeenCalled();
  });

  it('grades MCQ, MSQ, TRUE_FALSE, and FILL_BLANK accurately and clamps negative marks to zero', async () => {
    attemptFindUnique.mockResolvedValueOnce({
      id: 'att-1',
      studentId: 'stu-1',
      test: { passingScore: 50, negativeMarking: true },
      answers: [
        {
          id: 'ans-mcq',
          response: 'o2',
          question: {
            type: QuestionType.MCQ,
            marks: 4,
            negativeMarks: 1,
            content: {},
            correctAnswer: [
              { id: 'o1', isCorrect: false },
              { id: 'o2', isCorrect: true },
            ],
          },
        },
        {
          id: 'ans-msq',
          response: ['b', 'a'],
          question: {
            type: QuestionType.MSQ,
            marks: 4,
            negativeMarks: 1,
            content: {},
            correctAnswer: [
              { id: 'a', isCorrect: true },
              { id: 'b', isCorrect: true },
              { id: 'c', isCorrect: false },
            ],
          },
        },
        {
          id: 'ans-tf-wrong',
          response: 'false',
          question: {
            type: QuestionType.TRUE_FALSE,
            marks: 2,
            negativeMarks: 1,
            content: {},
            correctAnswer: 'true',
          },
        },
        {
          id: 'ans-fill',
          response: '  Paris  ',
          question: {
            type: QuestionType.FILL_BLANK,
            marks: 2,
            negativeMarks: 0,
            content: {},
            correctAnswer: ['paris'],
          },
        },
      ],
    });

    await processor.handleGradeAttempt(makeJob('att-1'));

    expect(answerUpdate).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        where: { id: 'ans-tf-wrong' },
        data: expect.objectContaining({ isCorrect: false, marksAwarded: 0 }) as unknown,
      }),
    );

    expect(attemptUpdate).toHaveBeenLastCalledWith({
      where: { id: 'att-1' },
      data: {
        status: AttemptStatus.GRADED,
        totalScore: 10,
        percentage: 83.33,
        passed: true,
      },
    });

    expect(eventEmit).toHaveBeenCalledWith(
      'attempt.graded',
      expect.objectContaining({
        attemptId: 'att-1',
        studentId: 'stu-1',
        totalScore: 10,
        passed: true,
        status: AttemptStatus.GRADED,
      }),
    );
  });

  it('keeps status in GRADING when an ESSAY question requires manual review', async () => {
    attemptFindUnique.mockResolvedValueOnce({
      id: 'att-2',
      studentId: 'stu-2',
      test: { passingScore: 60, negativeMarking: false },
      answers: [
        {
          id: 'ans-essay',
          response: 'Long written response',
          question: {
            type: QuestionType.ESSAY,
            marks: 10,
            negativeMarks: 0,
            content: {},
            correctAnswer: null,
          },
        },
      ],
    });

    await processor.handleGradeAttempt(makeJob('att-2'));

    expect(attemptUpdate).toHaveBeenLastCalledWith({
      where: { id: 'att-2' },
      data: {
        status: AttemptStatus.GRADING,
        totalScore: 0,
        percentage: 0,
        passed: false,
      },
    });
  });
});

