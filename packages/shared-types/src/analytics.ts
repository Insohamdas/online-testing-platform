import type { NotificationType, QuestionType } from './enums';

export interface ScoreBucket {
  range: string;
  count: number;
}

export interface QuestionStat {
  questionId: string;
  order: number;
  type: QuestionType;
  correctPercentage: number;
  avgTimeTaken: number;
  totalAnswers: number;
}

export interface TestAnalytics {
  testId: string;
  totalAttempts: number;
  completedAttempts: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  passingRate: number;
  averageDuration: number;
  scoreDistribution: ScoreBucket[];
  questionStats: QuestionStat[];
}

export interface OrgOverview {
  totalTests: number;
  totalCandidates: number;
  totalAttempts: number;
  passRate: number;
  avgScore: number;
  activityLast30Days: { date: string; attempts: number }[];
  activityLast90Days: { date: string; attempts: number }[];
}

export interface CandidateAnalytics {
  userId: string;
  totalAttempts: number;
  passedAttempts: number;
  averageScore: number;
  scoreHistory: { testId: string; testTitle: string; score: number; date: string }[];
  weakAreas: string[];
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

