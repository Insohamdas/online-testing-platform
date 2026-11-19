'use client';

import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input } from '@examforge/ui';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@examforge/ui';
import { RichEditor } from './rich-editor';
import { Plus, Trash2, CheckCircle } from 'lucide-react';
import { cn } from '@examforge/ui';

const QUESTION_TYPES = [
  { value: 'MCQ', label: 'Multiple Choice (Single)' },
  { value: 'MSQ', label: 'Multiple Choice (Multi)' },
  { value: 'TRUE_FALSE', label: 'True / False' },
  { value: 'SHORT_ANSWER', label: 'Short Answer' },
  { value: 'ESSAY', label: 'Essay' },
  { value: 'FILL_BLANK', label: 'Fill in the Blank' },
  { value: 'CODING', label: 'Coding' },
];

const optionSchema = z.object({ text: z.string().min(1), isCorrect: z.boolean() });
const questionSchema = z.object({
  questionText: z.string().min(1, 'Question text is required'),
  type: z.string().min(1),
  marks: z.coerce.number().positive().default(1),
  difficulty: z.string().default('MEDIUM'),
  explanation: z.string().optional(),
  tags: z.string().optional(),
  options: z.array(optionSchema).optional(),
  correctAnswer: z.string().optional(),
  sampleAnswer: z.string().optional(),
  starterCode: z.string().optional(),
  codeLanguage: z.string().optional(),
});
export type QuestionFormData = z.infer<typeof questionSchema>;

interface QuestionFormProps {
  onSubmit: (data: QuestionFormData) => void;
  onCancel: () => void;
  defaultValues?: Partial<QuestionFormData>;
  isPending?: boolean;
}

export function QuestionForm({ onSubmit, onCancel, defaultValues, isPending }: QuestionFormProps) {
  const { register, control, handleSubmit, watch, setValue, formState: { errors } } = useForm<QuestionFormData>({
    resolver: zodResolver(questionSchema),
    defaultValues: {
      type: 'MCQ', marks: 1, difficulty: 'MEDIUM',
      options: [{ text: '', isCorrect: false }, { text: '', isCorrect: false }],
      ...defaultValues,
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'options' });
  const qType = watch('type');
  const [questionHtml, setQuestionHtml] = useState(defaultValues?.questionText ?? '');

  return (
    <form onSubmit={handleSubmit((d) => onSubmit({ ...d, questionText: questionHtml }))} className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Type</label>
          <Select value={qType} onValueChange={(v) => setValue('type', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {QUESTION_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Marks</label>
          <Input type="number" {...register('marks')} />
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Difficulty</label>
          <Select value={watch('difficulty')} onValueChange={(v) => setValue('difficulty', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {['EASY','MEDIUM','HARD'].map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium">Question *</label>
        <RichEditor content={questionHtml} onChange={setQuestionHtml} placeholder="Type your question..." />
        {errors.questionText && <p className="text-xs text-destructive">{errors.questionText.message}</p>}
      </div>

      {/* MCQ / MSQ options */}
      {(qType === 'MCQ' || qType === 'MSQ') && (
        <div className="space-y-2">
          <label className="text-sm font-medium">Options <span className="text-xs text-muted-foreground">(click ✓ to mark correct)</span></label>
          {fields.map((field, idx) => (
            <div key={field.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (qType === 'MCQ') {
                    fields.forEach((_, i) => setValue(`options.${i}.isCorrect`, i === idx));
                  } else {
                    setValue(`options.${idx}.isCorrect`, !watch(`options.${idx}.isCorrect`));
                  }
                }}
                className={cn(
                  'p-1 rounded-full',
                  watch(`options.${idx}.isCorrect`) ? 'text-green-500' : 'text-muted-foreground',
                )}
              >
                <CheckCircle className="h-5 w-5" />
              </button>
              <Input {...register(`options.${idx}.text`)} placeholder={`Option ${idx + 1}`} className="flex-1" />
              {fields.length > 2 && (
                <button type="button" onClick={() => remove(idx)} className="text-destructive hover:text-destructive/80">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => append({ text: '', isCorrect: false })}>
            <Plus className="h-3 w-3 mr-1" /> Add Option
          </Button>
        </div>
      )}

      {/* True/False */}
      {qType === 'TRUE_FALSE' && (
        <div className="space-y-1">
          <label className="text-sm font-medium">Correct Answer</label>
          <Select value={watch('correctAnswer') ?? ''} onValueChange={(v) => setValue('correctAnswer', v)}>
            <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="true">True</SelectItem>
              <SelectItem value="false">False</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Short Answer / Fill */}
      {(qType === 'SHORT_ANSWER' || qType === 'FILL_BLANK') && (
        <div className="space-y-1">
          <label className="text-sm font-medium">Sample / Correct Answer</label>
          <Input {...register('sampleAnswer')} placeholder="Acceptable answer(s), comma-separated" />
        </div>
      )}

      {/* Coding */}
      {qType === 'CODING' && (
        <div className="space-y-2">
          <div className="space-y-1">
            <label className="text-sm font-medium">Language</label>
            <Select value={watch('codeLanguage') ?? 'javascript'} onValueChange={(v) => setValue('codeLanguage', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {['javascript', 'python', 'java', 'cpp', 'typescript'].map((l) => (
                  <SelectItem key={l} value={l}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium">Starter Code</label>
            <textarea {...register('starterCode')} className="w-full font-mono text-sm border rounded-md p-3 h-28 resize-none bg-muted/30" placeholder="// Starter code" />
          </div>
        </div>
      )}

      {/* Explanation */}
      <div className="space-y-1">
        <label className="text-sm font-medium">Explanation</label>
        <Input {...register('explanation')} placeholder="Shown after grading" />
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium">Tags</label>
        <Input {...register('tags')} placeholder="comma-separated tags" />
      </div>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" isLoading={isPending ?? false}>Save Question</Button>
      </div>
    </form>
  );
}
