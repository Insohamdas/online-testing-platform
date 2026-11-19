// ─────────────────────────────────────────────────────────────
// ENUMS
// ─────────────────────────────────────────────────────────────

export enum OrgPlan {
  FREE = 'FREE',
  STARTER = 'STARTER',
  PRO = 'PRO',
  ENTERPRISE = 'ENTERPRISE',
}

export enum UserRole {
  COMPANY_ADMIN = 'COMPANY_ADMIN',
  INSTITUTE_ADMIN = 'INSTITUTE_ADMIN',
  TEACHER = 'TEACHER',
}

export enum InstituteStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  EXPIRED = 'EXPIRED',
}

export enum QuestionType {
  MCQ = 'MCQ',
  MSQ = 'MSQ',
  TRUE_FALSE = 'TRUE_FALSE',
  FILL_BLANK = 'FILL_BLANK',
  SHORT_ANSWER = 'SHORT_ANSWER',
  ESSAY = 'ESSAY',
  CODING = 'CODING',
  DRAG_DROP = 'DRAG_DROP',
}

export enum AttemptStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  SUBMITTED = 'SUBMITTED',
  GRADING = 'GRADING',
  GRADED = 'GRADED',
  FLAGGED = 'FLAGGED',
}

export enum DifficultyLevel {
  ONE = 1,
  TWO = 2,
  THREE = 3,
  FOUR = 4,
  FIVE = 5,
}

export enum ProctoringEventType {
  TAB_SWITCH = 'tab_switch',
  FULLSCREEN_EXIT = 'fullscreen_exit',
  COPY_ATTEMPT = 'copy_attempt',
  RIGHT_CLICK = 'right_click',
  MULTIPLE_FACES = 'multiple_faces',
  NO_FACE_DETECTED = 'no_face_detected',
  VPN_DETECTED = 'vpn_detected',
  MULTIPLE_DEVICES = 'multiple_devices',
  KEYBOARD_SHORTCUT = 'keyboard_shortcut',
  WINDOW_BLUR = 'window_blur',
  PASTE_ATTEMPT = 'paste_attempt',
}

export enum EventSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

// ─────────────────────────────────────────────────────────────
// ORGANIZATION
// ─────────────────────────────────────────────────────────────

export interface BrandingConfig {
  primaryColor: string;
  logoUrl?: string;
  faviconUrl?: string;
  fontFamily?: string;
  coverImageUrl?: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan: OrgPlan;
  brandingConfig: BrandingConfig | null;
  customDomain: string | null;
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────
// USER / AUTH
// ─────────────────────────────────────────────────────────────

export interface UserProfile {
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  timezone?: string;
  bio?: string;
}

export interface User {
  id: string;
  orgId: string;
  email: string;
  role: UserRole;
  profile: UserProfile | null;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

export interface RegisterRequest {
  orgName: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

// ─────────────────────────────────────────────────────────────
// QUESTION CONTENT TYPES (JSONB)
// ─────────────────────────────────────────────────────────────

export interface McqOption {
  id: string;
  text: string;
  isCorrect: boolean;
  explanation?: string;
}

export interface McqContent {
  text: string;
  htmlContent?: string;
}

export type McqOptions = McqOption[];

export interface TrueFalseContent {
  text: string;
  htmlContent?: string;
}

export type TrueFalseCorrectAnswer = boolean;

export interface FillBlankContent {
  template: string; // e.g., "The capital of France is {{blank}}"
  htmlContent?: string;
}

export type FillBlankCorrectAnswer = string[];

export interface ShortAnswerContent {
  text: string;
  htmlContent?: string;
  maxWords?: number;
}

export interface EssayContent {
  text: string;
  htmlContent?: string;
  minWords?: number;
  maxWords?: number;
  rubric?: string;
}

export interface TestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  timeLimit?: number; // ms
  memoryLimit?: number; // MB
}

export interface CodingContent {
  text: string;
  htmlContent?: string;
  language: CodingLanguage;
  starterCode?: string;
  testCases: TestCase[];
}

export enum CodingLanguage {
  JAVASCRIPT = 'javascript',
  TYPESCRIPT = 'typescript',
  PYTHON = 'python',
  JAVA = 'java',
  CPP = 'cpp',
  C = 'c',
  GO = 'go',
  RUST = 'rust',
}

export interface DragDropItem {
  id: string;
  text: string;
  correctZoneId: string;
}

export interface DragDropZone {
  id: string;
  label: string;
}

export interface DragDropContent {
  text: string;
  htmlContent?: string;
  items: DragDropItem[];
  zones: DragDropZone[];
}

export type QuestionContent =
  | McqContent
  | TrueFalseContent
  | FillBlankContent
  | ShortAnswerContent
  | EssayContent
  | CodingContent
  | DragDropContent;

export type QuestionCorrectAnswer =
  | McqOptions
  | TrueFalseCorrectAnswer
  | FillBlankCorrectAnswer
  | Record<string, string> // drag-drop: itemId → zoneId
  | null;

// ─────────────────────────────────────────────────────────────
// QUESTION
// ─────────────────────────────────────────────────────────────

export interface Question {
  id: string;
  sectionId: string;
  type: QuestionType;
  content: QuestionContent;
  options: McqOptions | null;
  correctAnswer: QuestionCorrectAnswer;
  marks: number;
  negativeMarks: number;
  difficulty: number;
  mediaUrls: string[];
  explanation: string | null;
  order: number;
  createdAt?: string;
}

export interface QuestionBank {
  id: string;
  orgId: string;
  name: string;
  tags: string[];
}

// ─────────────────────────────────────────────────────────────
// TEST & SECTION
// ─────────────────────────────────────────────────────────────

export interface AntiCheatConfig {
  enforceFullscreen: boolean;
  disableCopyPaste: boolean;
  detectTabSwitch: boolean;
  detectMultipleFaces: boolean;
  detectNoFace: boolean;
  autoSubmitOnFlags: number; // number of tab_switch flags before auto-submit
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

// ─────────────────────────────────────────────────────────────
// ATTEMPT & ANSWER
// ─────────────────────────────────────────────────────────────

export type AnswerResponse =
  | string           // MCQ option id, TRUE_FALSE "true"/"false", SHORT_ANSWER, ESSAY, FILL_BLANK
  | string[]         // MSQ option ids
  | Record<string, string>  // drag-drop itemId → zoneId, coding params
  | null;

export interface Answer {
  id: string;
  attemptId: string;
  questionId: string;
  response: AnswerResponse;
  isCorrect: boolean | null;
  marksAwarded: number | null;
  timeTaken: number | null; // seconds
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
  flags: Record<string, number> | null; // flagType → count
  answers?: Answer[];
}

export interface StartAttemptResponse {
  attempt: Attempt;
  questions: Question[]; // shuffled if enabled, no correct answers exposed
  remainingSeconds: number;
}

export interface SaveAnswerRequest {
  questionId: string;
  response: AnswerResponse;
  timeTaken?: number;
}

// ─────────────────────────────────────────────────────────────
// PROCTORING
// ─────────────────────────────────────────────────────────────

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
  total: number; // 0–100
  breakdown: Record<string, number>;
  level: 'low' | 'medium' | 'high' | 'critical';
}

// ─────────────────────────────────────────────────────────────
// ANALYTICS
// ─────────────────────────────────────────────────────────────

export interface ScoreBucket {
  range: string; // e.g. "0-10"
  count: number;
}

export interface QuestionStat {
  questionId: string;
  order: number;
  type: QuestionType;
  correctPercentage: number;
  avgTimeTaken: number; // seconds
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
  averageDuration: number; // seconds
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

// ─────────────────────────────────────────────────────────────
// NOTIFICATIONS
// ─────────────────────────────────────────────────────────────

export enum NotificationType {
  TEST_INVITATION = 'TEST_INVITATION',
  TEST_REMINDER = 'TEST_REMINDER',
  RESULTS_READY = 'RESULTS_READY',
  CERTIFICATE_ISSUED = 'CERTIFICATE_ISSUED',
  MEMBER_INVITE = 'MEMBER_INVITE',
  MANUAL_GRADING_NEEDED = 'MANUAL_GRADING_NEEDED',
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

// ─────────────────────────────────────────────────────────────
// API RESPONSE WRAPPER
// ─────────────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  message: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// ─────────────────────────────────────────────────────────────
// EXPORTS / CERTIFICATES
// ─────────────────────────────────────────────────────────────

export interface ExportJobResult {
  jobId: string;
  status: 'queued' | 'processing' | 'done' | 'failed';
  downloadUrl?: string;
  expiresAt?: string;
}

export interface CertificateData {
  id: string;
  candidateName: string;
  testTitle: string;
  score: number;
  passingScore: number;
  issuedAt: string;
  verificationUrl: string;
  organizationName: string;
  logoUrl?: string;
}

// ─────────────────────────────────────────────────────────────
// RE-EXPORTS
// ─────────────────────────────────────────────────────────────

export type { JWTPayload };

interface JWTPayload {
  sub: string;
  email: string;
  orgId: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}
