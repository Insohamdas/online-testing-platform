import { stripHtml, type QuestionFormData } from '@/components/question-form';

const DIFFICULTY_MAP: Record<string, number> = {
  EASY: 1,
  MEDIUM: 3,
  HARD: 5,
};

/** Maps the QuestionForm state to the backend CreateQuestionDto shape. */
export function buildQuestionPayload(data: QuestionFormData): Record<string, unknown> {
  const text = stripHtml(data.questionText);
  const baseContent: Record<string, unknown> = {
    text,
    htmlContent: data.questionText,
  };
  const payload: Record<string, unknown> = {
    type: data.type,
    marks: data.marks,
    difficulty: DIFFICULTY_MAP[data.difficulty] ?? 3,
    ...(data.explanation?.trim() ? { explanation: data.explanation.trim() } : {}),
  };

  switch (data.type) {
    case 'MCQ':
    case 'MSQ': {
      const options = (data.options ?? []).map((opt, idx) => ({
        id: `o${idx + 1}`,
        text: opt.text.trim(),
        isCorrect: opt.isCorrect,
      }));
      return {
        ...payload,
        content: baseContent,
        options,
        correctAnswer: options.filter((opt) => opt.isCorrect),
      };
    }
    case 'TRUE_FALSE':
      return {
        ...payload,
        content: baseContent,
        correctAnswer: data.correctAnswer === 'true',
      };
    case 'SHORT_ANSWER':
      return {
        ...payload,
        content: {
          ...baseContent,
          ...(data.sampleAnswer?.trim() ? { sampleAnswer: data.sampleAnswer.trim() } : {}),
        },
      };
    case 'ESSAY':
      return {
        ...payload,
        content: { ...baseContent, minWords: 50, maxWords: 1000 },
      };
    case 'FILL_BLANK':
      return {
        ...payload,
        content: { ...baseContent, template: text },
        correctAnswer: (data.sampleAnswer ?? '')
          .split(',')
          .map((answer) => answer.trim())
          .filter(Boolean),
      };
    case 'CODING':
      return {
        ...payload,
        content: {
          ...baseContent,
          language: data.codeLanguage ?? 'javascript',
          starterCode: data.starterCode ?? '',
          testCases: [],
        },
      };
    default:
      return { ...payload, content: baseContent };
  }
}

