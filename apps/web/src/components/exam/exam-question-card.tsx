'use client';

import { Badge, Card, CardContent } from '@examora/ui';
import { cn } from '@examora/ui';
import { Flag } from 'lucide-react';
import type { ExamQuestion } from './types';

interface ExamQuestionCardProps {
  question: ExamQuestion;
  index: number;
  answer: unknown;
  isFlagged: boolean;
  onAnswer: (questionId: string, answer: unknown) => void;
  onToggleFlag: (questionId: string) => void;
}

export function ExamQuestionCard({
  question,
  index,
  answer,
  isFlagged,
  onAnswer,
  onToggleFlag,
}: ExamQuestionCardProps) {
  const questionHtml = question.content?.htmlContent ?? question.content?.text ?? '';

  return (
    <Card className="max-w-3xl mx-auto">
      <CardContent className="p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-medium bg-muted px-2 py-0.5 rounded">Q{index + 1}</span>
              <Badge variant="secondary">{question.type}</Badge>
              <span className="text-xs text-muted-foreground">{question.marks} pt</span>
              {question.sectionTitle && (
                <span className="text-xs text-muted-foreground">• {question.sectionTitle}</span>
              )}
            </div>
            <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: questionHtml }} />
          </div>
          <button
            type="button"
            onClick={() => onToggleFlag(question.id)}
            className={cn(isFlagged ? 'text-amber-500' : 'text-muted-foreground hover:text-amber-400')}
          >
            <Flag className="h-5 w-5" />
          </button>
        </div>

        {question.type === 'MCQ' && (
          <div className="space-y-2">
            {(question.options ?? []).map((opt, idx) => {
              const optionId = opt.id || `o${idx + 1}`;
              const isSelected = typeof answer === 'string' && answer === optionId;
              return (
                <label
                  key={optionId}
                  className={cn(
                    'flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors',
                    isSelected ? 'border-primary bg-primary/5' : 'hover:bg-muted/50',
                  )}
                >
                  <input
                    type="radio"
                    name={`q-${question.id}`}
                    value={optionId}
                    checked={isSelected}
                    onChange={() => onAnswer(question.id, optionId)}
                  />
                  <span className="text-sm">{opt.text}</span>
                </label>
              );
            })}
          </div>
        )}

        {question.type === 'MSQ' && (
          <div className="space-y-2">
            {(question.options ?? []).map((opt, idx) => {
              const optionId = opt.id || `o${idx + 1}`;
              const selected = Array.isArray(answer) ? (answer as string[]) : [];
              const isSelected = selected.includes(optionId);
              return (
                <label
                  key={optionId}
                  className={cn(
                    'flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors',
                    isSelected ? 'border-primary bg-primary/5' : 'hover:bg-muted/50',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() =>
                      onAnswer(
                        question.id,
                        isSelected ? selected.filter((id) => id !== optionId) : [...selected, optionId],
                      )
                    }
                  />
                  <span className="text-sm">{opt.text}</span>
                </label>
              );
            })}
            <p className="text-xs text-muted-foreground">Select all that apply</p>
          </div>
        )}

        {question.type === 'TRUE_FALSE' && (
          <div className="flex gap-3">
            {['true', 'false'].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => onAnswer(question.id, val)}
                className={cn(
                  'flex-1 py-3 rounded-lg border font-medium capitalize transition-colors',
                  answer === val ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted',
                )}
              >
                {val}
              </button>
            ))}
          </div>
        )}

        {['SHORT_ANSWER', 'ESSAY', 'FILL_BLANK'].includes(question.type) && (
          <textarea
            className="w-full border rounded-lg p-3 text-sm resize-none min-h-[120px]"
            placeholder="Type your answer..."
            value={typeof answer === 'string' ? answer : ''}
            onChange={(e) => onAnswer(question.id, e.target.value)}
          />
        )}

        {question.type === 'CODING' && (
          <div className="space-y-2">
            <div className="text-xs text-muted-foreground font-mono">
              Language: {question.content?.language ?? 'javascript'}
            </div>
            <textarea
              className="w-full border rounded-lg p-3 text-sm font-mono bg-muted/30 min-h-[200px]"
              placeholder="// Write your solution..."
              value={typeof answer === 'string' ? answer : question.content?.starterCode ?? ''}
              onChange={(e) => onAnswer(question.id, e.target.value)}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

