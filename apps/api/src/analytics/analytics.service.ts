import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { AttemptStatus } from '../generated/prisma';

export interface CandidateAttemptRow {
  attemptId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  score: number;
  percentage: number;
  passed: boolean;
  duration: number; // seconds
  startedAt: string;
  submittedAt: string | null;
  questionsAnswered: number;
  correctAnswers: number;
}

export interface QuestionHeatmapItem {
  questionId: string;
  order: number;
  sectionTitle: string;
  type: string;
  marks: number;
  correctPercentage: number;
  avgTimeTaken: number;
  totalAnswers: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface TimeVsScorePoint {
  attemptId: string;
  candidateName: string;
  duration: number; // minutes
  score: number;
  passed: boolean;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getTestAnalytics(testId: string, orgId: string) {
    const test = await this.prisma.test.findFirst({
      where: { id: testId, orgId },
      include: {
        sections: {
          include: { questions: { select: { id: true, marks: true, type: true, order: true } } },
        },
      },
    });
    if (!test) throw new NotFoundException('Test not found');

    const attempts = await this.prisma.attempt.findMany({
      where: { testId, status: AttemptStatus.GRADED },
      include: {
        answers: {
          select: { questionId: true, isCorrect: true, timeTaken: true, marksAwarded: true },
        },
      },
    });

    const totalAttempts = attempts.length;
    if (totalAttempts === 0) {
      return {
        testId,
        totalAttempts: 0,
        completedAttempts: 0,
        averageScore: 0,
        highestScore: 0,
        lowestScore: 0,
        passingRate: 0,
        averageDuration: 0,
        scoreDistribution: this.buildDistribution([]),
        questionStats: [],
      };
    }

    const scores = attempts.map((a) => a.percentage ?? 0);
    const averageScore = scores.reduce((s, c) => s + c, 0) / totalAttempts;
    const highestScore = Math.max(...scores);
    const lowestScore = Math.min(...scores);
    const passingRate = (attempts.filter((a) => a.passed === true).length / totalAttempts) * 100;

    const durations = attempts
      .filter((a) => a.submittedAt)
      .map((a) => Math.floor((a.submittedAt!.getTime() - a.startedAt.getTime()) / 1000));
    const averageDuration = durations.length > 0 ? durations.reduce((s, d) => s + d, 0) / durations.length : 0;

    // Question-level stats
    const allQuestions = test.sections.flatMap((s) => s.questions);
    const questionStats = allQuestions.map((q) => {
      const relatedAnswers = attempts.flatMap((a) => a.answers.filter((ans) => ans.questionId === q.id));
      const totalAnswers = relatedAnswers.length;
      const correctCount = relatedAnswers.filter((a) => a.isCorrect === true).length;
      const timeTakens = relatedAnswers.filter((a) => a.timeTaken != null).map((a) => a.timeTaken!);
      const avgTime = timeTakens.length > 0 ? timeTakens.reduce((s, t) => s + t, 0) / timeTakens.length : 0;
      return {
        questionId: q.id,
        order: q.order,
        type: q.type,
        correctPercentage: totalAnswers > 0 ? (correctCount / totalAnswers) * 100 : 0,
        avgTimeTaken: Math.round(avgTime),
        totalAnswers,
      };
    });

    return {
      testId,
      totalAttempts,
      completedAttempts: totalAttempts,
      averageScore: Math.round(averageScore * 10) / 10,
      highestScore: Math.round(highestScore * 10) / 10,
      lowestScore: Math.round(lowestScore * 10) / 10,
      passingRate: Math.round(passingRate * 10) / 10,
      averageDuration: Math.round(averageDuration),
      scoreDistribution: this.buildDistribution(scores),
      questionStats,
    };
  }

  /**
   * Detailed analytics for a specific test including scatter plot data,
   * candidate list, and question heatmap.
   */
  async getDetailedTestAnalytics(testId: string, orgId: string) {
    const test = await this.prisma.test.findFirst({
      where: { id: testId, orgId },
      include: {
        sections: {
          orderBy: { order: 'asc' },
          include: {
            questions: {
              orderBy: { order: 'asc' },
              select: { id: true, marks: true, type: true, order: true, content: true },
            },
          },
        },
      },
    });
    if (!test) throw new NotFoundException('Test not found');

    const attempts = await this.prisma.attempt.findMany({
      where: { testId, status: { in: [AttemptStatus.GRADED, AttemptStatus.SUBMITTED] } },
      include: {
        student: { select: { id: true, email: true, name: true } },
        answers: {
          select: { questionId: true, isCorrect: true, timeTaken: true, marksAwarded: true },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });

    const totalQuestions = test.sections.reduce((sum, s) => sum + s.questions.length, 0);
    const totalMarks = test.sections.reduce(
      (sum, s) => sum + s.questions.reduce((qs, q) => qs + q.marks, 0),
      0,
    );

    // Basic stats
    const gradedAttempts = attempts.filter((a) => a.status === AttemptStatus.GRADED);
    const scores = gradedAttempts.map((a) => a.percentage ?? 0);
    const totalAttempts = gradedAttempts.length;

    const basicStats = {
      totalAttempts,
      averageScore: totalAttempts > 0 ? Math.round((scores.reduce((s, c) => s + c, 0) / totalAttempts) * 10) / 10 : 0,
      highestScore: totalAttempts > 0 ? Math.round(Math.max(...scores) * 10) / 10 : 0,
      lowestScore: totalAttempts > 0 ? Math.round(Math.min(...scores) * 10) / 10 : 0,
      passingRate: totalAttempts > 0
        ? Math.round((gradedAttempts.filter((a) => a.passed === true).length / totalAttempts) * 1000) / 10
        : 0,
      medianScore: this.calculateMedian(scores),
      standardDeviation: this.calculateStdDev(scores),
    };

    // Score distribution
    const scoreDistribution = this.buildDistribution(scores);

    // Time vs Score scatter data
    const timeVsScore: TimeVsScorePoint[] = gradedAttempts
      .filter((a) => a.submittedAt)
      .map((a) => {
        const name = a.student.name || a.student.email;
        const duration = Math.round((a.submittedAt!.getTime() - a.startedAt.getTime()) / 60000); // minutes
        return {
          attemptId: a.id,
          candidateName: name,
          duration,
          score: Math.round((a.percentage ?? 0) * 10) / 10,
          passed: a.passed ?? false,
        };
      });

    // Candidate list
    const candidates: CandidateAttemptRow[] = attempts.map((a) => {
      const name = a.student.name || a.student.email.split('@')[0] || 'Unknown';
      const duration = a.submittedAt
        ? Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 1000)
        : 0;
      const correctAnswers = a.answers.filter((ans) => ans.isCorrect === true).length;
      return {
        attemptId: a.id,
        candidateId: a.student.id,
        candidateName: name,
        candidateEmail: a.student.email,
        score: Math.round((a.totalScore ?? 0) * 10) / 10,
        percentage: Math.round((a.percentage ?? 0) * 10) / 10,
        passed: a.passed ?? false,
        duration,
        startedAt: a.startedAt.toISOString(),
        submittedAt: a.submittedAt?.toISOString() ?? null,
        questionsAnswered: a.answers.length,
        correctAnswers,
      };
    });

    // Question heatmap
    const questionHeatmap: QuestionHeatmapItem[] = [];
    for (const section of test.sections) {
      for (const q of section.questions) {
        const relatedAnswers = gradedAttempts.flatMap((a) =>
          a.answers.filter((ans) => ans.questionId === q.id),
        );
        const totalAnswers = relatedAnswers.length;
        const correctCount = relatedAnswers.filter((a) => a.isCorrect === true).length;
        const correctPercentage = totalAnswers > 0 ? (correctCount / totalAnswers) * 100 : 0;
        const timeTakens = relatedAnswers.filter((a) => a.timeTaken != null).map((a) => a.timeTaken!);
        const avgTime = timeTakens.length > 0 ? timeTakens.reduce((s, t) => s + t, 0) / timeTakens.length : 0;

        // Determine difficulty based on correct percentage
        let difficulty: 'easy' | 'medium' | 'hard' = 'medium';
        if (correctPercentage >= 70) difficulty = 'easy';
        else if (correctPercentage < 40) difficulty = 'hard';

        const content = q.content as { text?: string } | null;
        questionHeatmap.push({
          questionId: q.id,
          order: q.order,
          sectionTitle: section.title,
          type: q.type,
          marks: q.marks,
          correctPercentage: Math.round(correctPercentage * 10) / 10,
          avgTimeTaken: Math.round(avgTime),
          totalAnswers,
          difficulty,
        });
      }
    }

    // Durations for average calculation
    const durations = gradedAttempts
      .filter((a) => a.submittedAt)
      .map((a) => Math.floor((a.submittedAt!.getTime() - a.startedAt.getTime()) / 1000));
    const averageDuration = durations.length > 0 ? durations.reduce((s, d) => s + d, 0) / durations.length : 0;

    return {
      testId,
      testTitle: test.title,
      testTimeLimit: test.timeLimitMinutes,
      passingScore: test.passingScore,
      totalQuestions,
      totalMarks,
      basicStats: {
        ...basicStats,
        averageDuration: Math.round(averageDuration),
      },
      scoreDistribution,
      timeVsScore,
      candidates,
      questionHeatmap,
    };
  }

  private calculateMedian(scores: number[]): number {
    if (scores.length === 0) return 0;
    const sorted = [...scores].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid]! : ((sorted[mid - 1]! + sorted[mid]!) / 2);
  }

  private calculateStdDev(scores: number[]): number {
    if (scores.length === 0) return 0;
    const avg = scores.reduce((s, c) => s + c, 0) / scores.length;
    const variance = scores.reduce((s, c) => s + Math.pow(c - avg, 2), 0) / scores.length;
    return Math.round(Math.sqrt(variance) * 10) / 10;
  }

  async getOrgOverview(orgId: string) {
    const [totalTests, totalStudents, totalAttempts, gradedAttempts] = await Promise.all([
      this.prisma.test.count({ where: { orgId, isDeleted: false } }),
      this.prisma.student.count({ where: { orgId } }),
      this.prisma.attempt.count({ where: { test: { orgId } } }),
      this.prisma.attempt.findMany({
        where: { test: { orgId }, status: AttemptStatus.GRADED },
        select: { passed: true, percentage: true, startedAt: true },
      }),
    ]);

    const passRate =
      gradedAttempts.length > 0
        ? (gradedAttempts.filter((a) => a.passed === true).length / gradedAttempts.length) * 100
        : 0;

    const avgScore =
      gradedAttempts.length > 0
        ? gradedAttempts.reduce((s, a) => s + (a.percentage ?? 0), 0) / gradedAttempts.length
        : 0;

    const now = new Date();
    const activityLast30Days = this.buildActivityData(gradedAttempts, 30, now);
    const activityLast90Days = this.buildActivityData(gradedAttempts, 90, now);

    return {
      totalTests,
      totalCandidates: totalStudents,
      totalAttempts,
      passRate: Math.round(passRate * 10) / 10,
      avgScore: Math.round(avgScore * 10) / 10,
      activityLast30Days,
      activityLast90Days,
    };
  }

  async getStudentAnalytics(studentId: string, orgId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, orgId },
    });
    if (!student) throw new NotFoundException('Student not found');

    const attempts = await this.prisma.attempt.findMany({
      where: { studentId, status: AttemptStatus.GRADED },
      include: { test: { select: { title: true } } },
      orderBy: { submittedAt: 'asc' },
    });

    const scoreHistory = attempts.map((a) => ({
      testId: a.testId,
      testTitle: a.test.title,
      score: a.percentage ?? 0,
      date: a.submittedAt?.toISOString() ?? a.startedAt.toISOString(),
    }));

    return {
      studentId,
      studentName: student.name,
      studentEmail: student.email,
      totalAttempts: attempts.length,
      passedAttempts: attempts.filter((a) => a.passed === true).length,
      averageScore:
        attempts.length > 0
          ? Math.round((attempts.reduce((s, a) => s + (a.percentage ?? 0), 0) / attempts.length) * 10) / 10
          : 0,
      scoreHistory,
      weakAreas: [],
    };
  }

  private buildDistribution(scores: number[]): Array<{ range: string; count: number }> {
    const buckets: Array<{ range: string; count: number }> = [];
    for (let i = 0; i < 10; i++) {
      const min = i * 10;
      const max = min + 10;
      buckets.push({
        range: `${min}-${max}`,
        count: scores.filter((s) => s >= min && (max === 100 ? s <= 100 : s < max)).length,
      });
    }
    return buckets;
  }

  private buildActivityData(
    attempts: Array<{ startedAt: Date }>,
    days: number,
    now: Date,
  ): Array<{ date: string; attempts: number }> {
    const result: Array<{ date: string; attempts: number }> = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0]!;
      const count = attempts.filter((a) => {
        const aDate = a.startedAt.toISOString().split('T')[0];
        return aDate === dateStr;
      }).length;
      result.push({ date: dateStr, attempts: count });
    }
    return result;
  }
}
