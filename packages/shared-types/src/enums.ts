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

export enum NotificationType {
  TEST_INVITATION = 'TEST_INVITATION',
  TEST_REMINDER = 'TEST_REMINDER',
  RESULTS_READY = 'RESULTS_READY',
  CERTIFICATE_ISSUED = 'CERTIFICATE_ISSUED',
  MEMBER_INVITE = 'MEMBER_INVITE',
  MANUAL_GRADING_NEEDED = 'MANUAL_GRADING_NEEDED',
}

