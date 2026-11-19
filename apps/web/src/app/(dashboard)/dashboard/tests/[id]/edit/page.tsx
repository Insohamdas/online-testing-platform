'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Send, ArrowLeft, GripVertical, Trash2 } from 'lucide-react';
import { Button, Badge, Card, CardContent, CardHeader, CardTitle } from '@examforge/ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@examforge/ui';
import { useTest, usePublishTest } from '@/hooks/use-tests';
import { QuestionForm, type QuestionFormData } from '@/components/question-form';
import { apiClient } from '@/lib/api-client';
import type { Section, Question } from '@examforge/shared-types';

export default function EditTestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: test, isLoading } = useTest(id);
  const { mutate: publishTest, isPending: isPublishing } = usePublishTest();
  const [addingQuestion, setAddingQuestion] = useState<string | null>(null); // sectionId
  const [addingSection, setAddingSection] = useState(false);
  const [sectionTitle, setSectionTitle] = useState('');

  const createSection = useMutation({
    mutationFn: async () => apiClient.post(`/tests/${id}/sections`, { title: sectionTitle, order: (test?.sections?.length ?? 0) + 1 }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tests', id] });
      setSectionTitle('');
      setAddingSection(false);
      toast.success('Section added');
    },
  });

  const createQuestion = useMutation({
    mutationFn: async ({ sectionId, data }: { sectionId: string; data: QuestionFormData }) => {
      const content = buildContent(data);
      await apiClient.post(`/sections/${sectionId}/questions`, {
        questionText: data.questionText,
        type: data.type,
        marks: data.marks,
        difficulty: data.difficulty,
        explanation: data.explanation,
        tags: data.tags?.split(',').map((t) => t.trim()).filter(Boolean) ?? [],
        content,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['tests', id] });
      setAddingQuestion(null);
      toast.success('Question added');
    },
  });

  const deleteQuestion = useMutation({
    mutationFn: async (questionId: string) => apiClient.delete(`/questions/${questionId}`),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['tests', id] }); toast.success('Deleted'); },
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
        {!test.isPublished && (
          <Button onClick={() => publishTest(id)} isLoading={isPublishing === true} variant="success">
            <Send className="h-4 w-4 mr-2" /> Publish
          </Button>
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

function buildContent(data: QuestionFormData): Record<string, unknown> {
  switch (data.type) {
    case 'MCQ':
    case 'MSQ': {
      const options = (data.options ?? []).map((o, i) => ({ id: String(i), text: o.text, isCorrect: o.isCorrect }));
      return { options, correctOptionIds: options.filter((o) => o.isCorrect).map((o) => o.id) };
    }
    case 'TRUE_FALSE': return { correctAnswer: data.correctAnswer };
    case 'SHORT_ANSWER': return { sampleAnswer: data.sampleAnswer, keywords: [] };
    case 'ESSAY': return { minWords: 50, maxWords: 1000 };
    case 'FILL_BLANK': return { blanks: (data.sampleAnswer ?? '').split(',').map((a) => ({ correctAnswers: [a.trim()] })) };
    case 'CODING': return { starterCode: data.starterCode ?? '', testCases: [], language: [data.codeLanguage ?? 'javascript'] };
    default: return {};
  }
}
