'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input, Textarea, Card, CardContent, CardHeader, CardTitle } from '@examora/ui';
import { useCreateTest } from '@/hooks/use-tests';
import { apiClient } from '@/lib/api-client';

const optionalNumber = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => (val === '' || val === null || val === undefined || Number.isNaN(val) ? undefined : Number(val)),
    z.number().int().min(min, `${label} must be at least ${min}`).max(max, `${label} must be at most ${max}`).optional(),
  );

const schema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().optional(),
  timeLimit: optionalNumber(1, 480, 'Time limit'),
  passingScore: optionalNumber(0, 100, 'Passing score'),
  maxAttempts: optionalNumber(1, 10, 'Max attempts'),
  instructions: z.string().optional(),
});
type CreateTestForm = z.infer<typeof schema>;

export default function NewTestPage() {
  const router = useRouter();
  const { mutateAsync: createTest, isPending } = useCreateTest();
  const { register, handleSubmit, formState: { errors } } = useForm<CreateTestForm>({
    resolver: zodResolver(schema),
    defaultValues: { timeLimit: 60, passingScore: 60, maxAttempts: 3 },
  });

  const onSubmit = async (data: CreateTestForm) => {
    try {
      const test = await createTest({
        title: data.title,
        ...(data.description?.trim() ? { description: data.description.trim() } : {}),
        ...(data.timeLimit !== undefined ? { timeLimitMinutes: data.timeLimit } : {}),
        ...(data.passingScore !== undefined ? { passingScore: data.passingScore } : {}),
        ...(data.maxAttempts !== undefined ? { maxAttempts: data.maxAttempts } : {}),
        ...(data.instructions?.trim() ? { instructions: data.instructions.trim() } : {}),
      });
      try {
        await apiClient.post(`/tests/${test.id}/sections`, { title: 'Section 1', order: 1 });
      } catch {
        // User can still add sections on the edit page
      }
      router.push(`/dashboard/tests/${test.id}/edit`);
    } catch {
      // Handled by useCreateTest onError toast
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Create New Test</h1>
        <p className="text-muted-foreground">Set up the basic details. You can add questions after.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)}>
        <Card>
          <CardHeader><CardTitle>Test Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Title *</label>
              <Input placeholder="e.g. JavaScript Fundamentals" {...register('title')} />
              {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Description</label>
              <Textarea placeholder="What is this test about?" rows={3} {...register('description')} />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">Time Limit (min)</label>
                <Input type="number" min={1} max={480} {...register('timeLimit')} />
                {errors.timeLimit && <p className="text-xs text-destructive">{errors.timeLimit.message}</p>}
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Passing Score (%)</label>
                <Input type="number" min={0} max={100} {...register('passingScore')} />
                {errors.passingScore && <p className="text-xs text-destructive">{errors.passingScore.message}</p>}
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Max Attempts</label>
                <Input type="number" min={1} max={10} {...register('maxAttempts')} />
                {errors.maxAttempts && <p className="text-xs text-destructive">{errors.maxAttempts.message}</p>}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Instructions</label>
              <Textarea placeholder="Instructions shown to candidates before the test" rows={4} {...register('instructions')} />
            </div>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
              <Button type="submit" isLoading={isPending}>Create & Add Questions</Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
