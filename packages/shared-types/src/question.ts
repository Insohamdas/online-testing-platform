import type { CodingLanguage, QuestionType } from './enums';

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
  template: string;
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
  timeLimit?: number;
  memoryLimit?: number;
}

export interface CodingContent {
  text: string;
  htmlContent?: string;
  language: CodingLanguage;
  starterCode?: string;
  testCases: TestCase[];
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
  | Record<string, string>
  | null;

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

