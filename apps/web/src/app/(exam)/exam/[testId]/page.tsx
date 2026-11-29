'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@examora/ui';
import { cn } from '@examora/ui';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  Maximize,
  ShieldAlert,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { getApiErrorMessage } from '@/lib/api-error';
import { getUserDisplayName } from '@/lib/user-display';
import { useAuthStore } from '@/store/auth-store';
import { useProctoringSocket } from '@/hooks/use-proctoring-socket';
import { useFaceDetection } from '@/hooks/use-face-detection';
import { ExamLobby } from '@/components/exam/exam-lobby';
import { ExamResultsView } from '@/components/exam/exam-results-view';
import { ExamQuestionCard } from '@/components/exam/exam-question-card';
import type {
  ExamQuestion,
  ExamStatusResponse,
  PublicTestInfo,
  StartExamResponse,
} from '@/components/exam/types';
import { toast } from 'sonner';
import 'katex/dist/katex.min.css';

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function ExamPage() {
  const { testId: accessCode } = useParams<{ testId: string }>();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isLoggedIn = useAuthStore((s) => s.isAuthenticated());

  const [testInfo, setTestInfo] = useState<PublicTestInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [starting, setStarting] = useState(false);

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [submittedAttemptId, setSubmittedAttemptId] = useState<string | null>(null);
  const [examResult, setExamResult] = useState<ExamStatusResponse | null>(null);

  const saveDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAnswerRef = useRef<{ questionId: string; answer: unknown } | null>(null);
  const sessionTokenRef = useRef<string | null>(null);
  sessionTokenRef.current = sessionToken;

  useEffect(() => {
    if (user) {
      setStudentName((prev) => prev || getUserDisplayName(user, ''));
      setStudentEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  useEffect(() => {
    if (!accessCode) return;
    setLoadingInfo(true);
    apiClient
      .get<{ data: PublicTestInfo }>(`/exam/${accessCode}`)
      .then((res) => {
        setTestInfo(res.data.data);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        setLoadError(getApiErrorMessage(err, 'Test not found or not published yet.'));
      })
      .finally(() => setLoadingInfo(false));
  }, [accessCode]);

  const { riskScore, sendEvent } = useProctoringSocket({
    attemptId: attemptId ?? undefined,
    userId: user?.id,
    enabled: !!attemptId && !!user?.id && !submittedAttemptId,
  });

  const reportEvent = useCallback(
    (type: string, data?: Record<string, unknown>) => {
      sendEvent(type, data);
      const token = sessionTokenRef.current;
      if (token) {
        void apiClient
          .post('/exam/event', { type, data }, { headers: { 'x-exam-session': token } })
          .catch(() => undefined);
      }
    },
    [sendEvent],
  );

  const { videoRef, modelsLoaded, cameraActive, lastFaceCount, error: faceError } = useFaceDetection({
    enabled: !!attemptId && !submittedAttemptId,
    intervalMs: 5000,
    onEvent: (type, data) => {
      reportEvent(type, data);
      if (type === 'no_face_detected') {
        toast.warning('No face detected — please stay in front of the camera');
      } else if (type === 'multiple_faces') {
        toast.warning(`Multiple faces detected (${String(data.faceCount)}) — only one person allowed`);
      }
    },
  });

  const submitExamNow = useCallback(
    async (auto = false) => {
      const token = sessionTokenRef.current;
      if (!token || !attemptId || isSubmitting) return;
      if (!auto) {
        setConfirmSubmitOpen(true);
        return;
      }
      setConfirmSubmitOpen(false);
      setIsSubmitting(true);
      try {
        if (saveDebounce.current) {
          clearTimeout(saveDebounce.current);
          saveDebounce.current = null;
        }
        if (pendingAnswerRef.current) {
          const pending = pendingAnswerRef.current;
          pendingAnswerRef.current = null;
          await apiClient.post('/exam/answer', pending, { headers: { 'x-exam-session': token } });
        }
        await apiClient.post('/exam/submit', {}, { headers: { 'x-exam-session': token } });
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => undefined);
        }
        toast.success('Test submitted!');
        setSubmittedAttemptId(attemptId);
      } catch (err: unknown) {
        toast.error(getApiErrorMessage(err, 'Submit failed'));
        setIsSubmitting(false);
      }
    },
    [attemptId, isSubmitting],
  );

  const hasTimer = remainingSeconds !== null;
  useEffect(() => {
    if (!attemptId || Boolean(submittedAttemptId) || !hasTimer) return;
    if (remainingSeconds !== null && remainingSeconds <= 0) {
      void submitExamNow(true);
      return;
    }
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          void submitExamNow(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [attemptId, submittedAttemptId, hasTimer, remainingSeconds, submitExamNow]);

  useEffect(() => {
    if (!submittedAttemptId || !sessionToken) return;
    let active = true;
    const fetchStatus = async () => {
      try {
        const res = await apiClient.get<{ data: ExamStatusResponse }>('/exam/status', {
          headers: { 'x-exam-session': sessionToken },
        });
        if (active) setExamResult(res.data.data);
      } catch {
        // Ignore transient poll errors; next interval retries
      }
    };
    void fetchStatus();
    const poll = setInterval(() => void fetchStatus(), 2000);
    return () => {
      active = false;
      clearInterval(poll);
    };
  }, [submittedAttemptId, sessionToken]);

  useEffect(() => {
    if (!attemptId || submittedAttemptId) return;
    const onVisibility = () => {
      if (document.hidden) {
        reportEvent('tab_switch');
        toast.warning('Tab switch detected!');
      }
    };
    const onFullscreen = () => {
      setIsFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement) reportEvent('fullscreen_exit');
    };
    const onBlur = () => reportEvent('window_blur');
    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      reportEvent('right_click');
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('blur', onBlur);
    document.addEventListener('contextmenu', onContext);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('contextmenu', onContext);
    };
  }, [attemptId, submittedAttemptId, reportEvent]);

  const handleStartExam = async (e: FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !studentEmail.trim()) {
      toast.error('Please enter your name and email');
      return;
    }
    setStarting(true);
    try {
      const res = await apiClient.post<{ data: StartExamResponse }>(`/exam/${accessCode}/start`, {
        name: studentName.trim(),
        email: studentEmail.trim(),
        ...(rollNumber.trim() ? { rollNumber: rollNumber.trim() } : {}),
      });
      const payload = res.data.data;
      setSessionToken(payload.sessionToken);
      setAttemptId(payload.attempt.id);
      setQuestions(payload.questions);
      setAnswers(payload.savedAnswers ?? {});
      setRemainingSeconds(payload.attempt.timeRemaining);
      if (payload.questions.length === 0) {
        toast.error('This test has no questions yet.');
      }
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Could not start exam'));
    } finally {
      setStarting(false);
    }
  };

  const handleAnswer = useCallback((questionId: string, answer: unknown) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
    pendingAnswerRef.current = { questionId, answer };
    if (saveDebounce.current) clearTimeout(saveDebounce.current);
    saveDebounce.current = setTimeout(() => {
      const token = sessionTokenRef.current;
      const pending = pendingAnswerRef.current;
      if (!token || !pending) return;
      pendingAnswerRef.current = null;
      void apiClient
        .post('/exam/answer', pending, { headers: { 'x-exam-session': token } })
        .catch(() => toast.error('Failed to save answer'));
    }, 300);
  }, []);

  const handleToggleFlag = useCallback((questionId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }, []);

  if (loadingInfo) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="text-sm text-muted-foreground">Loading test details…</p>
        </div>
      </div>
    );
  }

  if (Boolean(loadError) || !testInfo) {
    return (
      <div className="h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Test Unavailable</CardTitle>
            <CardDescription>{loadError ?? 'This test could not be found.'}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => router.push('/dashboard/tests')}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back to Tests
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submittedAttemptId) {
    return (
      <ExamResultsView
        testTitle={testInfo.title}
        attemptId={submittedAttemptId}
        examResult={examResult}
        isLoggedIn={isLoggedIn}
        onViewDetails={(id) => router.push(`/results/${id}`)}
        onBackToTests={() => router.push('/dashboard/tests')}
      />
    );
  }

  if (!attemptId) {
    return (
      <ExamLobby
        testInfo={testInfo}
        accessCode={accessCode}
        studentName={studentName}
        studentEmail={studentEmail}
        rollNumber={rollNumber}
        starting={starting}
        onNameChange={setStudentName}
        onEmailChange={setStudentEmail}
        onRollNumberChange={setRollNumber}
        onSubmit={handleStartExam}
      />
    );
  }

  const currentQuestion = questions[currentIdx];
  if (!currentQuestion) {
    return (
      <div className="h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>No Questions Found</CardTitle>
            <CardDescription>This test does not contain any questions yet.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => router.push('/dashboard/tests')}>
              Back to Tests
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col select-none">
      <header className="border-b bg-card px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <span className="font-bold text-primary">Examora</span>
          <span className="text-sm font-medium hidden sm:inline truncate max-w-[200px]">{testInfo.title}</span>
          <Badge variant="secondary">
            {Object.keys(answers).length}/{questions.length} done
          </Badge>
        </div>
        <div
          className={cn(
            'flex items-center gap-1 font-mono font-bold',
            remainingSeconds !== null && remainingSeconds < 300 && 'text-destructive',
          )}
        >
          <Clock className="h-4 w-4" />
          {remainingSeconds !== null ? formatTimer(remainingSeconds) : 'Untimed'}
        </div>
        <div className="flex items-center gap-2">
          {!isFullscreen && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void document.documentElement.requestFullscreen().catch(() => undefined)}
            >
              <Maximize className="h-3.5 w-3.5 mr-1" />
              Fullscreen
            </Button>
          )}
          <Button size="sm" variant="destructive" onClick={() => void submitExamNow()} isLoading={isSubmitting}>
            Submit
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <nav className="hidden md:flex flex-col w-52 border-r p-3 gap-1 overflow-y-auto">
          <div className="mb-3 rounded-lg overflow-hidden bg-muted relative">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full aspect-video object-cover mirror"
              style={{ transform: 'scaleX(-1)' }}
            />
            <div className="absolute top-1 left-1 flex items-center gap-1">
              <div className={cn('h-2 w-2 rounded-full', cameraActive ? 'bg-green-500 animate-pulse' : 'bg-red-500')} />
              <span className="text-[10px] text-white bg-black/50 px-1 rounded">
                {cameraActive
                  ? modelsLoaded
                    ? `${lastFaceCount} face${lastFaceCount !== 1 ? 's' : ''}`
                    : 'Loading AI…'
                  : 'No camera'}
              </span>
            </div>
            {faceError && (
              <div className="absolute bottom-0 inset-x-0 bg-destructive/90 text-white text-[10px] px-1 py-0.5 text-center">
                {faceError}
              </div>
            )}
          </div>

          {riskScore.total > 0 && (
            <div
              className={cn(
                'mb-2 px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors',
                riskScore.level === 'critical'
                  ? 'bg-red-100 text-red-800 border border-red-300'
                  : riskScore.level === 'high'
                    ? 'bg-orange-100 text-orange-800 border border-orange-300'
                    : riskScore.level === 'medium'
                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                      : 'bg-green-100 text-green-800 border border-green-300',
              )}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Risk: {riskScore.total}/100 ({riskScore.level})
            </div>
          )}

          <p className="text-xs font-medium text-muted-foreground uppercase mb-2">Questions</p>
          {questions.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentIdx(idx)}
              className={cn(
                'flex items-center gap-2 px-2 py-1.5 rounded text-sm font-medium transition-colors text-left',
                idx === currentIdx
                  ? 'bg-primary text-primary-foreground'
                  : flagged.has(item.id)
                    ? 'bg-amber-100 text-amber-800'
                    : answers[item.id] !== undefined
                      ? 'bg-green-100 text-green-800'
                      : 'hover:bg-muted',
              )}
            >
              <span className="w-5 text-xs">{idx + 1}</span>
              {flagged.has(item.id) && <Flag className="h-3 w-3" />}
              {answers[item.id] !== undefined && !flagged.has(item.id) && <CheckCircle2 className="h-3 w-3" />}
            </button>
          ))}
        </nav>

        <main className="flex-1 overflow-y-auto p-6">
          <ExamQuestionCard
            question={currentQuestion}
            index={currentIdx}
            answer={answers[currentQuestion.id]}
            isFlagged={flagged.has(currentQuestion.id)}
            onAnswer={handleAnswer}
            onToggleFlag={handleToggleFlag}
          />

          <div className="flex items-center justify-between max-w-3xl mx-auto mt-4">
            <Button variant="outline" size="sm" disabled={currentIdx === 0} onClick={() => setCurrentIdx((i) => i - 1)}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              {currentIdx + 1} of {questions.length}
            </span>
            {currentIdx < questions.length - 1 ? (
              <Button size="sm" onClick={() => setCurrentIdx((i) => i + 1)}>
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button size="sm" variant="destructive" onClick={() => void submitExamNow()} isLoading={isSubmitting}>
                Submit Test
              </Button>
            )}
          </div>
        </main>
      </div>

      <Dialog open={confirmSubmitOpen} onOpenChange={setConfirmSubmitOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Exam?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            You have answered {Object.keys(answers).length} of {questions.length} question
            {questions.length === 1 ? '' : 's'}. Once submitted, you cannot change your answers.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setConfirmSubmitOpen(false)}>
              Keep Reviewing
            </Button>
            <Button variant="destructive" onClick={() => void submitExamNow(true)} isLoading={isSubmitting}>
              Confirm Submit
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
