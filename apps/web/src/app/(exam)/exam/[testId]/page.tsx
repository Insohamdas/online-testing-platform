'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, useCallback, useRef } from 'react';
import { Button, Badge, Card, CardContent } from '@examforge/ui';
import { cn } from '@examforge/ui';
import { Clock, CheckCircle2, Flag, Maximize, ChevronLeft, ChevronRight, ShieldAlert } from 'lucide-react';
import { useStartAttempt, useSaveAnswer, useSubmitAttempt } from '@/hooks/use-attempts';
import { useProctoringSocket } from '@/hooks/use-proctoring-socket';
import { useFaceDetection } from '@/hooks/use-face-detection';
import { useAuthStore } from '@/store/auth-store';
import { toast } from 'sonner';
import 'katex/dist/katex.min.css';

interface QuestionItem {
  id: string; type: string; content: Record<string, unknown>;
  marks: number; order: number; questionText: string;
}

export default function ExamPage() {
  const { testId } = useParams<{ testId: string }>();
  const router = useRouter();
  const { mutateAsync: startAttempt } = useStartAttempt();
  const { mutate: saveAnswer } = useSaveAnswer();
  const { mutateAsync: submitAttempt } = useSubmitAttempt();

  const user = useAuthStore((s) => s.user);

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [started, setStarted] = useState(false);
  const saveDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Proctoring Socket ────────────────────────────────────────
  const { riskScore, sendEvent } = useProctoringSocket({
    attemptId: attemptId ?? undefined,
    userId: user?.id,
    enabled: !!attemptId && !!user?.id,
  });

  // ── Face Detection via Webcam ────────────────────────────────
  const { videoRef, modelsLoaded, cameraActive, lastFaceCount, error: faceError } = useFaceDetection({
    enabled: !!attemptId,
    intervalMs: 5000,
    onEvent: (type, data) => {
      sendEvent(type, data);
      if (type === 'no_face_detected') {
        toast.warning('No face detected — please stay in front of the camera');
      } else if (type === 'multiple_faces') {
        toast.warning(`Multiple faces detected (${data.faceCount}) — only one person allowed`);
      }
    },
  });

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2,'0')}:${String(s % 60).padStart(2,'0')}`;

  // Start attempt on mount
  useEffect(() => {
    startAttempt(testId).then((d) => { setAttemptId(d.attempt.id); setQuestions(d.questions as QuestionItem[]); setRemainingSeconds(d.remainingSeconds); setStarted(true); }).catch(() => { toast.error('Could not start test'); router.push('/dashboard'); });
  }, [testId]);

  // Timer countdown
  useEffect(() => {
    if (!started || remainingSeconds <= 0) return;
    const interval = setInterval(() => {
      setRemainingSeconds((s) => {
        if (s <= 1) {
          clearInterval(interval);
          void handleSubmit(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [started]);

  // Anti-cheat: tab visibility (via Socket.io)
  useEffect(() => {
    if (!attemptId) return;
    const h = () => {
      if (document.hidden) {
        sendEvent('tab_switch');
        toast.warning('Tab switch detected!');
      }
    };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, [attemptId, sendEvent]);

  // Anti-cheat: fullscreen (via Socket.io)
  useEffect(() => {
    const h = () => {
      setIsFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement && attemptId) {
        sendEvent('fullscreen_exit');
      }
    };
    document.addEventListener('fullscreenchange', h);
    return () => document.removeEventListener('fullscreenchange', h);
  }, [attemptId, sendEvent]);

  // Anti-cheat: copy/paste/keyboard shortcuts (via Socket.io)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'a', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        sendEvent('keyboard_shortcut', { key: e.key });
        toast.warning('Keyboard shortcuts are disabled');
      }
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [attemptId, sendEvent]);

  // Anti-cheat: window blur
  useEffect(() => {
    if (!attemptId) return;
    const h = () => {
      sendEvent('window_blur');
    };
    window.addEventListener('blur', h);
    return () => window.removeEventListener('blur', h);
  }, [attemptId, sendEvent]);

  // Anti-cheat: context menu
  useEffect(() => {
    const h = (e: MouseEvent) => {
      e.preventDefault();
      sendEvent('right_click');
    };
    document.addEventListener('contextmenu', h);
    return () => document.removeEventListener('contextmenu', h);
  }, [sendEvent]);

  const handleAnswer = useCallback((questionId: string, answer: unknown) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
    if (saveDebounce.current) clearTimeout(saveDebounce.current);
    saveDebounce.current = setTimeout(() => {
      if (attemptId) {
        saveAnswer({ attemptId, questionId, answer });
      }
    }, 1500);
  }, [attemptId, saveAnswer]);

  const handleSubmit = async (auto = false) => {
    if (!attemptId || isSubmitting) return;
    if (!auto && !confirm('Submit the test? This cannot be undone.')) return;
    setIsSubmitting(true);
    try {
      const result = await submitAttempt(attemptId);
      if (document.fullscreenElement) await document.exitFullscreen();
      router.push(`/results/${result.id}`);
    } catch {
      setIsSubmitting(false);
    }
  };

  const q = questions[currentIdx];
  if (!started || !q) return <div className="h-screen flex items-center justify-center"><p className="animate-pulse text-muted-foreground">Loading exam…</p></div>;

  return (
    <div className="min-h-screen bg-background flex flex-col select-none">
      {/* Header */}
      <header className="border-b bg-card px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <span className="font-bold text-primary">ExamForge</span>
          <Badge variant="secondary">{Object.keys(answers).length}/{questions.length} done</Badge>
        </div>
        <div className={cn('flex items-center gap-1 font-mono font-bold', remainingSeconds < 300 && 'text-destructive')}>
          <Clock className="h-4 w-4" />{fmt(remainingSeconds)}
        </div>
        <div className="flex items-center gap-2">
          {!isFullscreen && <Button size="sm" variant="outline" onClick={() => void document.documentElement.requestFullscreen()}><Maximize className="h-3.5 w-3.5 mr-1" />Fullscreen</Button>}
          <Button size="sm" variant="destructive" onClick={() => void handleSubmit()} isLoading={isSubmitting}>
            Submit
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Question Nav */}
        <nav className="hidden md:flex flex-col w-52 border-r p-3 gap-1 overflow-y-auto">
          {/* Webcam Preview */}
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
                {cameraActive ? (modelsLoaded ? `${lastFaceCount} face${lastFaceCount !== 1 ? 's' : ''}` : 'Loading AI…') : 'No camera'}
              </span>
            </div>
            {faceError && (
              <div className="absolute bottom-0 inset-x-0 bg-destructive/90 text-white text-[10px] px-1 py-0.5 text-center">
                {faceError}
              </div>
            )}
          </div>
          {/* Risk Score Badge */}
          {riskScore.total > 0 && (
            <div className={cn(
              'mb-2 px-2 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors',
              riskScore.level === 'critical' ? 'bg-red-100 text-red-800 border border-red-300' :
              riskScore.level === 'high' ? 'bg-orange-100 text-orange-800 border border-orange-300' :
              riskScore.level === 'medium' ? 'bg-amber-100 text-amber-800 border border-amber-300' :
              'bg-green-100 text-green-800 border border-green-300',
            )}>
              <ShieldAlert className="h-3.5 w-3.5" />
              Risk: {riskScore.total}/100 ({riskScore.level})
            </div>
          )}
          <p className="text-xs font-medium text-muted-foreground uppercase mb-2">Questions</p>
          {questions.map((item, idx) => (
            <button key={item.id} onClick={() => setCurrentIdx(idx)}
              className={cn('flex items-center gap-2 px-2 py-1.5 rounded text-sm font-medium transition-colors text-left',
                idx === currentIdx ? 'bg-primary text-primary-foreground' :
                  flagged.has(item.id) ? 'bg-amber-100 text-amber-800' :
                    answers[item.id] !== undefined ? 'bg-green-100 text-green-800' : 'hover:bg-muted')}>
              <span className="w-5 text-xs">{idx + 1}</span>
              {flagged.has(item.id) && <Flag className="h-3 w-3" />}
              {answers[item.id] !== undefined && !flagged.has(item.id) && <CheckCircle2 className="h-3 w-3" />}
            </button>
          ))}
        </nav>

        {/* Question Area */}
        <main className="flex-1 overflow-y-auto p-6">
          <Card className="max-w-3xl mx-auto">
            <CardContent className="p-6 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xs font-medium bg-muted px-2 py-0.5 rounded">Q{currentIdx + 1}</span>
                    <Badge variant="secondary">{q.type}</Badge>
                    <span className="text-xs text-muted-foreground">{q.marks} pt</span>
                  </div>
                  <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: q.questionText }} />
                </div>
                <button onClick={() => setFlagged((p) => { const n = new Set(p); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); return n; })}
                  className={cn(flagged.has(q.id) ? 'text-amber-500' : 'text-muted-foreground hover:text-amber-400')}>
                  <Flag className="h-5 w-5" />
                </button>
              </div>

              {q.type === 'MCQ' && (
                <div className="space-y-2">
                  {((q.content as { options?: Array<{ id: string; text: string }> }).options ?? []).map((opt) => (
                    <label key={opt.id} className={cn('flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors', answers[q.id] === opt.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50')}>
                      <input type="radio" name={`q-${q.id}`} value={opt.id} checked={answers[q.id] === opt.id} onChange={() => handleAnswer(q.id, opt.id)} />
                      <span className="text-sm">{opt.text}</span>
                    </label>
                  ))}
                </div>
              )}

              {q.type === 'MSQ' && (
                <div className="space-y-2">
                  {((q.content as { options?: Array<{ id: string; text: string }> }).options ?? []).map((opt) => {
                    const sel = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
                    return (
                      <label key={opt.id} className={cn('flex items-center gap-3 p-3 border rounded-lg cursor-pointer transition-colors', sel.includes(opt.id) ? 'border-primary bg-primary/5' : 'hover:bg-muted/50')}>
                        <input type="checkbox" checked={sel.includes(opt.id)} onChange={() => handleAnswer(q.id, sel.includes(opt.id) ? sel.filter((x) => x !== opt.id) : [...sel, opt.id])} />
                        <span className="text-sm">{opt.text}</span>
                      </label>
                    );
                  })}
                  <p className="text-xs text-muted-foreground">Select all that apply</p>
                </div>
              )}

              {q.type === 'TRUE_FALSE' && (
                <div className="flex gap-3">
                  {['true', 'false'].map((v) => (
                    <button key={v} onClick={() => handleAnswer(q.id, v)}
                      className={cn('flex-1 py-3 rounded-lg border font-medium capitalize transition-colors', answers[q.id] === v ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted')}>
                      {v}
                    </button>
                  ))}
                </div>
              )}

              {['SHORT_ANSWER', 'ESSAY', 'FILL_BLANK'].includes(q.type) && (
                <textarea className="w-full border rounded-lg p-3 text-sm resize-none min-h-[120px]" placeholder="Type your answer..."
                  value={(answers[q.id] as string) ?? ''} onChange={(e) => handleAnswer(q.id, e.target.value)} />
              )}
            </CardContent>
          </Card>

          {/* Navigation */}
          <div className="flex items-center justify-between max-w-3xl mx-auto mt-4">
            <Button variant="outline" size="sm" disabled={currentIdx === 0} onClick={() => setCurrentIdx((i) => i - 1)}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <span className="text-sm text-muted-foreground">{currentIdx + 1} of {questions.length}</span>
            {currentIdx < questions.length - 1
              ? <Button size="sm" onClick={() => setCurrentIdx((i) => i + 1)}>Next <ChevronRight className="h-4 w-4 ml-1" /></Button>
              : <Button size="sm" variant="destructive" onClick={() => void handleSubmit()}>Submit Test</Button>}
          </div>
        </main>
      </div>
    </div>
  );
}
