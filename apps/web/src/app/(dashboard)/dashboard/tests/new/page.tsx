'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Input, Textarea, Card, CardContent, CardHeader, CardTitle } from '@examforge/ui';
import { useCreateTest } from '@/hooks/use-tests';

const schema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().optional(),
  timeLimit: z.coerce.number().int().positive().optional().nullable(),
  passingScore: z.coerce.number().min(0).max(100).optional().nullable(),
  maxAttempts: z.coerce.number().int().positive().optional().nullable(),
  instructions: z.string().optional(),
});
type CreateTestForm = z.infer<typeof schema>;

export default function NewTestPage() {
  const router = useRouter();
  const { mutate: createTest, isPending } = useCreateTest();
  const { register, handleSubmit, formState: { errors } } = useForm<CreateTestForm>({
    resolver: zodResolver(schema),
    defaultValues: { timeLimit: 60, passingScore: 60, maxAttempts: 3 },
  });

  const onSubmit = (data: CreateTestForm) => {
    createTest({
      title: data.title,
      ...(data.description ? { description: data.description } : {}),
      ...(data.timeLimit != null ? { timeLimitMinutes: data.timeLimit } : {}),
      ...(data.passingScore != null ? { passingScore: data.passingScore } : {}),
      ...(data.maxAttempts != null ? { maxAttempts: data.maxAttempts } : {}),
      ...(data.instructions ? { instructions: data.instructions } : {}),
    }, {
      onSuccess: (test) => router.push(`/dashboard/tests/${test.id}/edit`),
    });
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
                <Input type="number" {...register('timeLimit')} />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Passing Score (%)</label>
                <Input type="number" {...register('passingScore')} />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Max Attempts</label>
                <Input type="number" {...register('maxAttempts')} />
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
