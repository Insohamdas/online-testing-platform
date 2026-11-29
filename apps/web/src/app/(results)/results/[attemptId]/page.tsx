'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button, Badge, Card, CardContent, CardHeader, CardTitle } from '@examora/ui';
import { cn } from '@examora/ui';
import { CheckCircle2, XCircle, Clock, ArrowLeft, Download } from 'lucide-react';
import { toast } from 'sonner';

interface GradingResult {
  attempt: {
    id: string; totalScore: number; percentage: number; passed: boolean; status: string;
    startedAt: string; submittedAt: string; test: { title: string; passingScore: number };
  };
  answers: {
    id: string; questionId: string; response: unknown; isCorrect: boolean | null; marksAwarded: number;
    question: {
      questionText?: string;
      content?: { text?: string; htmlContent?: string };
      marks: number; type: string; explanation: string | null;
    };
  }[];
}

export default function ResultsPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();
  const { data, isLoading } = useQuery<GradingResult>({
    queryKey: ['results', attemptId],
    queryFn: async () => (await apiClient.get<{ data: GradingResult }>(`/grading/results/${attemptId}`)).data.data,
    refetchInterval: (q) => (['SUBMITTED', 'GRADING'].includes(q.state.data?.attempt.status ?? '') ? 3000 : false),
  });

  if (isLoading) return <div className="h-screen flex items-center justify-center"><p className="animate-pulse text-muted-foreground">Loading results…</p></div>;
  if (!data) return <div className="h-screen flex items-center justify-center text-center"><div><p className="text-muted-foreground mb-4">Results not found</p><Button onClick={() => router.push('/dashboard')}>Go to Dashboard</Button></div></div>;

  const { attempt, answers } = data;
  const isGrading = ['SUBMITTED', 'GRADING'].includes(attempt.status);
  const duration = attempt.submittedAt ? Math.round((new Date(attempt.submittedAt).getTime() - new Date(attempt.startedAt).getTime()) / 60000) : null;

  return (
    <div className="min-h-screen bg-muted/30 p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <button onClick={() => router.push('/dashboard')} className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm">
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </button>

        <Card>
          <CardContent className="p-6">
            {isGrading ? (
              <div className="text-center py-6"><p className="text-lg font-medium animate-pulse">Grading in progress…</p></div>
            ) : (
              <div className="text-center">
                <div className={cn('inline-flex items-center justify-center w-20 h-20 rounded-full mb-4', attempt.passed ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-500')}>
                  {attempt.passed ? <CheckCircle2 className="h-10 w-10" /> : <XCircle className="h-10 w-10" />}
                </div>
                <h1 className="text-2xl font-bold">{attempt.test.title}</h1>
                <p className="text-5xl font-bold mt-4 mb-1">{attempt.percentage?.toFixed(1)}%</p>
                <p className="text-muted-foreground text-sm">{attempt.totalScore} points</p>
                <Badge className="mt-2" variant={attempt.passed ? 'success' : 'destructive'}>{attempt.passed ? 'PASSED' : 'FAILED'}</Badge>
                <div className="flex items-center justify-center gap-6 mt-4 text-sm text-muted-foreground">
                  {duration != null && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{duration} min</span>}
                  <span>Pass mark: {attempt.test.passingScore}%</span>
                </div>
                {attempt.passed && (
                  <Button className="mt-4" variant="outline" size="sm" onClick={() => toast.info('Certificate download coming soon!')}>
                    <Download className="h-3.5 w-3.5 mr-1.5" /> Certificate
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {!isGrading && (
          <Card>
            <CardHeader><CardTitle>Question Review</CardTitle></CardHeader>
            <CardContent className="divide-y">
              {answers.map((ans, idx) => (
                <div key={ans.id} className="py-4 space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="text-xs text-muted-foreground w-5">{idx + 1}.</span>
                    <div className="flex-1">
                      <div
                        className="prose prose-sm max-w-none text-sm"
                        dangerouslySetInnerHTML={{
                          __html:
                            ans.question.content?.htmlContent ??
                            ans.question.content?.text ??
                            ans.question.questionText ??
                            '',
                        }}
                      />
                      <div className="flex items-center gap-2 mt-2">
                        {ans.isCorrect === null ? <Badge variant="secondary">Manual review</Badge> :
                          ans.isCorrect ? <Badge variant="success">Correct</Badge> : <Badge variant="destructive">Incorrect</Badge>}
                        <span className="text-xs text-muted-foreground">{ans.marksAwarded ?? 0}/{ans.question.marks} pts</span>
                      </div>
                      {ans.question.explanation && (
                        <div className="mt-2 p-3 bg-blue-50 rounded-md text-xs text-blue-800"><strong>Explanation:</strong> {ans.question.explanation}</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
