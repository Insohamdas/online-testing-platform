export interface PublicTestInfo {
  id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  timeLimitMinutes: number | null;
  organization: { name: string };
}

export interface ExamOption {
  id: string;
  text: string;
}

export interface ExamQuestion {
  id: string;
  sectionId: string;
  sectionTitle: string;
  type: string;
  content: {
    text?: string;
    htmlContent?: string;
    starterCode?: string;
    language?: string;
  };
  options: ExamOption[] | null;
  marks: number;
  order: number;
}

export interface StartExamResponse {
  sessionToken: string;
  attempt: { id: string; startedAt: string; timeRemaining: number | null };
  test: { id: string; title: string; instructions: string | null; timeLimitMinutes: number | null };
  questions: ExamQuestion[];
  savedAnswers: Record<string, unknown>;
}

export interface ExamStatusResponse {
  status: string;
  submittedAt: string | null;
  totalScore?: number;
  percentage?: number;
  passed?: boolean;
}

