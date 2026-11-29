'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Send, ArrowLeft, GripVertical, Trash2, ExternalLink, Copy } from 'lucide-react';
import { Button, Badge, Card, CardContent, CardHeader, CardTitle } from '@examora/ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@examora/ui';
import { useTest, usePublishTest } from '@/hooks/use-tests';
import { QuestionForm, type QuestionFormData } from '@/components/question-form';
import { apiClient } from '@/lib/api-client';
import { getApiErrorMessage } from '@/lib/api-error';
import { buildQuestionPayload } from '@/lib/question-payload';
import type { Section, Question } from '@examora/shared-types';

export default function EditTestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: test, isLoading } = useTest(id);
  const { mutate: publishTest, isPending: isPublishing } = usePublishTest();
  const [addingQuestion, setAddingQuestion] = useState<string | null>(null);
  const [addingSection, setAddingSection] = useState(false);
  const [sectionTitle, setSectionTitle] = useState('');

  const createSection = useMutation({
    mutationFn: async () => {
      const title = sectionTitle.trim();
      if (!title) throw new Error('Section title is required');
      return apiClient.post(`/tests/${id}/sections`, { title, order: (test?.sections?.length ?? 0) + 1 });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tests', id] });
      setSectionTitle('');
      setAddingSection(false);
      toast.success('Section added');
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, 'Failed to add section')),
  });

  const createQuestion = useMutation({
    mutationFn: async ({ sectionId, data }: { sectionId: string; data: QuestionFormData }) => {
      const payload = buildQuestionPayload(data);
      await apiClient.post(`/sections/${sectionId}/questions`, payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tests', id] });
      setAddingQuestion(null);
      toast.success('Question added');
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, 'Failed to add question')),
  });

  const deleteQuestion = useMutation({
    mutationFn: async (questionId: string) => apiClient.delete(`/questions/${questionId}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tests', id] });
      toast.success('Deleted');
    },
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, 'Failed to delete question')),
  });

  if (isLoading) return <div className="h-full flex items-center justify-center"><p className="animate-pulse text-muted-foreground">Loading…</p></div>;
  if (!test) return <div className="text-center text-muted-foreground py-12">Test not found</div>;

  const totalQ = (test.sections ?? []).reduce((s: number, sec: Section) => s + (sec.questions?.length ?? 0), 0);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{test.title}</h1>
            <Badge variant={test.isPublished ? 'success' : 'secondary'}>
              {test.isPublished ? 'Published' : 'Draft'}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{totalQ} questions · {test.timeLimitMinutes ?? '–'} min</p>
        </div>
        {!test.isPublished ? (
          <Button onClick={() => publishTest(id)} isLoading={isPublishing === true} variant="success">
            <Send className="h-4 w-4 mr-2" /> Publish
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            {test.accessCode && (
              <Badge variant="outline" className="font-mono text-xs px-2.5 py-1">
                Code: {test.accessCode}
              </Badge>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const url = `${window.location.origin}/exam/${test.accessCode ?? test.id}`;
                void navigator.clipboard.writeText(url);
                toast.success('Exam link copied!');
              }}
            >
              <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy Link
            </Button>
            <Link href={`/exam/${test.accessCode ?? test.id}`} target="_blank">
              <Button type="button" size="sm">
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Take Test
              </Button>
            </Link>
          </div>
        )}
      </div>

      {/* Sections */}
      {(test.sections ?? []).map((section: Section) => (
        <Card key={section.id}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{section.title}</CardTitle>
            <p className="text-xs text-muted-foreground">{section.questions?.length ?? 0} questions</p>
          </CardHeader>
          <CardContent className="space-y-2">
            {(section.questions ?? []).map((q: Question, idx: number) => (
              <div key={q.id} className="flex items-center gap-2 p-2 border rounded-md hover:bg-muted/30 group">
                <GripVertical className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground w-5">{idx + 1}.</span>
                <div
                  className="flex-1 text-sm line-clamp-1"
                  dangerouslySetInnerHTML={{ __html: typeof q.content === 'object' && q.content !== null ? (q.content as unknown as Record<string, string>).htmlContent ?? (q.content as unknown as Record<string, string>).text ?? '' : String(q.content) }}
                />
                <Badge variant="secondary" className="text-xs">{q.type}</Badge>
                <span className="text-xs text-muted-foreground">{q.marks}pt</span>
                <button
                  onClick={() => { if (confirm('Delete?')) deleteQuestion.mutate(q.id); }}
                  className="opacity-0 group-hover:opacity-100 text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <Button
              type="button" variant="outline" size="sm"
              onClick={() => setAddingQuestion(section.id)}
            >
              <Plus className="h-3 w-3 mr-1" /> Add Question
            </Button>
          </CardContent>
        </Card>
      ))}

      {/* Add Section */}
      {addingSection ? (
        <Card>
          <CardContent className="p-4 flex gap-2">
            <input
              autoFocus
              className="flex-1 border rounded-md px-3 py-2 text-sm"
              placeholder="Section title"
              value={sectionTitle}
              onChange={(e) => setSectionTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createSection.mutate()}
            />
            <Button size="sm" onClick={() => createSection.mutate()} isLoading={createSection.isPending}>Add</Button>
            <Button size="sm" variant="outline" onClick={() => setAddingSection(false)}>Cancel</Button>
          </CardContent>
        </Card>
      ) : (
        <Button variant="outline" className="w-full" onClick={() => setAddingSection(true)}>
          <Plus className="h-4 w-4 mr-2" /> Add Section
        </Button>
      )}

      {/* Question Dialog */}
      <Dialog open={!!addingQuestion} onOpenChange={(o) => !o && setAddingQuestion(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add Question</DialogTitle></DialogHeader>
          {addingQuestion && (
            <QuestionForm
              onSubmit={(data) => createQuestion.mutate({ sectionId: addingQuestion, data })}
              onCancel={() => setAddingQuestion(null)}
              isPending={createQuestion.isPending}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
