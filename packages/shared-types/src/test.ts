import type { AttemptStatus, EventSeverity, ProctoringEventType } from './enums';
import type { Question } from './question';

export interface AntiCheatConfig {
  enforceFullscreen: boolean;
  disableCopyPaste: boolean;
  detectTabSwitch: boolean;
  detectMultipleFaces: boolean;
  detectNoFace: boolean;
  autoSubmitOnFlags: number;
  blockVpn: boolean;
  detectMultipleDevices: boolean;
  webcamRequired: boolean;
}

export interface Section {
  id: string;
  testId: string;
  title: string;
  order: number;
  questions?: Question[];
}

export interface Test {
  id: string;
  orgId: string;
  title: string;
  description: string | null;
  instructions: string | null;
  timeLimitMinutes: number | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  startTime: string | null;
  endTime: string | null;
  maxAttempts: number;
  passingScore: number | null;
  negativeMarking: boolean;
  antiCheatConfig: AntiCheatConfig | null;
  isPublished: boolean;
  isDeleted: boolean;
  accessCode?: string | null;
  sections?: Section[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateTestRequest {
  title: string;
  description?: string;
  instructions?: string;
  timeLimitMinutes?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  startTime?: string;
  endTime?: string;
  maxAttempts?: number;
  passingScore?: number;
  negativeMarking?: boolean;
  antiCheatConfig?: AntiCheatConfig;
}

export type AnswerResponse = string | string[] | Record<string, string> | null;

export interface Answer {
  id: string;
  attemptId: string;
  questionId: string;
  response: AnswerResponse;
  isCorrect: boolean | null;
  marksAwarded: number | null;
  timeTaken: number | null;
  gradedAt: string | null;
}

export interface Attempt {
  id: string;
  testId: string;
  userId: string;
  status: AttemptStatus;
  startedAt: string;
  submittedAt: string | null;
  totalScore: number | null;
  percentage: number | null;
  passed: boolean | null;
  ipAddress: string | null;
  deviceInfo: Record<string, unknown> | null;
  flags: Record<string, number> | null;
  answers?: Answer[];
}

export interface StartAttemptResponse {
  attempt: Attempt;
  questions: Question[];
  remainingSeconds: number;
}

export interface SaveAnswerRequest {
  questionId: string;
  response: AnswerResponse;
  timeTaken?: number;
}

export interface ProctorEventData {
  type: ProctoringEventType;
  severity: EventSeverity;
  description?: string;
  metadata?: Record<string, unknown>;
}

export interface ProctorEvent {
  id: string;
  attemptId: string;
  type: string;
  data: ProctorEventData | null;
  timestamp: string;
}

export interface RiskScore {
  total: number;
  breakdown: Record<string, number>;
  level: 'low' | 'medium' | 'high' | 'critical';
}

