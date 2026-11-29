export interface ExcelExportJob {
  exportId: string;
  testId: string;
  orgId: string;
  requestedBy: string;
}

export interface PdfExportJob {
  exportId: string;
  testId: string;
  orgId: string;
  requestedBy: string;
}

export interface CertificateJob {
  exportId: string;
  attemptId: string;
  orgId: string;
  requestedBy: string;
}

export interface ExportBranding {
  primaryColor?: string;
  logoUrl?: string;
}

export interface TestWithRelations {
  id: string;
  title: string;
  timeLimitMinutes: number | null;
  passingScore: number | null;
  org: { name: string; brandingConfig: unknown };
  sections: {
    title: string;
    questions: {
      id: string;
      type: string;
      content: unknown;
      marks: number;
      order: number;
    }[];
  }[];
  attempts: {
    id: string;
    status: string;
    passed: boolean | null;
    percentage: number | null;
    totalScore: number | null;
    startedAt: Date;
    submittedAt: Date | null;
    student: { id: string; email: string; name: string };
    answers: {
      questionId: string;
      isCorrect: boolean | null;
      marksAwarded: number | null;
      question?: { id: string; order: number; content: unknown };
    }[];
  }[];
}

export interface AttemptWithRelations {
  id: string;
  passed: boolean | null;
  percentage: number | null;
  submittedAt: Date | null;
  startedAt: Date;
  student: { id: string; email: string; name: string };
  test: {
    id: string;
    title: string;
    org: { name: string; brandingConfig: unknown };
  };
}

