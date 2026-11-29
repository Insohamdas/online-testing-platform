'use client';

import { Badge, Button, Card, CardContent } from '@examora/ui';
import { cn } from '@examora/ui';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import type { ExamStatusResponse } from './types';

interface ExamResultsViewProps {
  testTitle: string;
  attemptId: string;
  examResult: ExamStatusResponse | null;
  isLoggedIn: boolean;
  onViewDetails: (attemptId: string) => void;
  onBackToTests: () => void;
}

export function ExamResultsView({
  testTitle,
  attemptId,
  examResult,
  isLoggedIn,
  onViewDetails,
  onBackToTests,
}: ExamResultsViewProps) {
  const isGrading = !examResult || ['SUBMITTED', 'GRADING'].includes(examResult.status);

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="max-w-lg w-full">
        <CardContent className="p-8 text-center space-y-4">
          {isGrading ? (
            <>
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
              <h1 className="text-2xl font-bold">Exam Submitted!</h1>
              <p className="text-sm text-muted-foreground">Grading your responses…</p>
            </>
          ) : (
            <>
              <div
                className={cn(
                  'inline-flex items-center justify-center w-20 h-20 rounded-full mx-auto',
                  examResult.passed ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-500',
                )}
              >
                {examResult.passed ? <CheckCircle2 className="h-10 w-10" /> : <XCircle className="h-10 w-10" />}
              </div>
              <h1 className="text-2xl font-bold">{testTitle}</h1>
              {examResult.percentage !== undefined && (
                <>
                  <p className="text-5xl font-bold">{examResult.percentage.toFixed(1)}%</p>
                  <p className="text-sm text-muted-foreground">{examResult.totalScore ?? 0} points</p>
                </>
              )}
              {examResult.passed !== undefined && (
                <Badge variant={examResult.passed ? 'success' : 'destructive'}>
                  {examResult.passed ? 'PASSED' : 'FAILED'}
                </Badge>
              )}
            </>
          )}
          {isLoggedIn && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button variant="outline" onClick={() => onViewDetails(attemptId)}>
                Detailed Review
              </Button>
              <Button onClick={onBackToTests}>Back to Tests</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

