'use client';

import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input } from '@examora/ui';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@examora/ui';
import { RichEditor } from './rich-editor';
import { Plus, Trash2, CheckCircle } from 'lucide-react';
import { cn } from '@examora/ui';

const QUESTION_TYPES = [
  { value: 'MCQ', label: 'Multiple Choice (Single)' },
  { value: 'MSQ', label: 'Multiple Choice (Multi)' },
  { value: 'TRUE_FALSE', label: 'True / False' },
  { value: 'SHORT_ANSWER', label: 'Short Answer' },
  { value: 'ESSAY', label: 'Essay' },
  { value: 'FILL_BLANK', label: 'Fill in the Blank' },
  { value: 'CODING', label: 'Coding' },
];

export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

const optionSchema = z.object({ text: z.string(), isCorrect: z.boolean() });
const questionSchema = z.object({
  questionText: z.string().refine((val) => stripHtml(val).length > 0, 'Question text is required'),
  type: z.string().min(1),
  marks: z.coerce.number().min(0.5, 'Marks must be at least 0.5').default(1),
  difficulty: z.string().default('MEDIUM'),
  explanation: z.string().optional(),
  tags: z.string().optional(),
  options: z.array(optionSchema).optional(),
  correctAnswer: z.string().optional(),
  sampleAnswer: z.string().optional(),
  starterCode: z.string().optional(),
  codeLanguage: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.type === 'MCQ' || data.type === 'MSQ') {
    const opts = data.options ?? [];
    if (opts.length < 2) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'At least 2 options are required', path: ['options'] });
      return;
    }
    if (opts.some((o) => o.text.trim().length === 0)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'All options must have text', path: ['options'] });
    }
    if (!opts.some((o) => o.isCorrect)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Mark at least one option as correct', path: ['options'] });
    }
  } else if (data.type === 'TRUE_FALSE') {
    if (data.correctAnswer !== 'true' && data.correctAnswer !== 'false') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Select True or False', path: ['correctAnswer'] });
    }
  } else if (data.type === 'FILL_BLANK') {
    if (!data.sampleAnswer?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter at least one acceptable answer', path: ['sampleAnswer'] });
    }
  }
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
      questionText: '',
      type: 'MCQ',
      marks: 1,
      difficulty: 'MEDIUM',
      codeLanguage: 'javascript',
      options: [{ text: '', isCorrect: false }, { text: '', isCorrect: false }],
      ...defaultValues,
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'options' });
  const qType = watch('type');

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="text-sm font-medium">Type</label>
          <Select value={qType} onValueChange={(v) => setValue('type', v, { shouldValidate: true })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {QUESTION_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Marks</label>
          <Input type="number" step="0.5" min={0.5} {...register('marks')} />
          {errors.marks && <p className="text-xs text-destructive">{errors.marks.message}</p>}
        </div>
        <div className="space-y-1">
          <label className="text-sm font-medium">Difficulty</label>
          <Select value={watch('difficulty')} onValueChange={(v) => setValue('difficulty', v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {['EASY', 'MEDIUM', 'HARD'].map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium">Question *</label>
        <Controller
          name="questionText"
          control={control}
          render={({ field }) => (
            <RichEditor
              content={field.value}
              onChange={field.onChange}
              placeholder="Type your question..."
            />
          )}
        />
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
                    fields.forEach((_, i) => setValue(`options.${i}.isCorrect`, i === idx, { shouldValidate: true }));
                  } else {
                    setValue(`options.${idx}.isCorrect`, !watch(`options.${idx}.isCorrect`), { shouldValidate: true });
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
          {errors.options?.root?.message && <p className="text-xs text-destructive">{errors.options.root.message}</p>}
          {typeof errors.options?.message === 'string' && <p className="text-xs text-destructive">{errors.options.message}</p>}
          <Button type="button" variant="outline" size="sm" onClick={() => append({ text: '', isCorrect: false })}>
            <Plus className="h-3 w-3 mr-1" /> Add Option
          </Button>
        </div>
      )}

      {/* True/False */}
      {qType === 'TRUE_FALSE' && (
        <div className="space-y-1">
          <label className="text-sm font-medium">Correct Answer *</label>
          <Select value={watch('correctAnswer') ?? ''} onValueChange={(v) => setValue('correctAnswer', v, { shouldValidate: true })}>
            <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="true">True</SelectItem>
              <SelectItem value="false">False</SelectItem>
            </SelectContent>
          </Select>
          {errors.correctAnswer && <p className="text-xs text-destructive">{errors.correctAnswer.message}</p>}
        </div>
      )}

      {/* Short Answer / Fill */}
      {(qType === 'SHORT_ANSWER' || qType === 'FILL_BLANK') && (
        <div className="space-y-1">
          <label className="text-sm font-medium">Sample / Correct Answer{qType === 'FILL_BLANK' ? ' *' : ''}</label>
          <Input {...register('sampleAnswer')} placeholder="Acceptable answer(s), comma-separated" />
          {errors.sampleAnswer && <p className="text-xs text-destructive">{errors.sampleAnswer.message}</p>}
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
