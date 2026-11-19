'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';
import { Button, Badge, Card, CardContent } from '@examforge/ui';
import { cn } from '@examforge/ui';
import {
  ShieldAlert,
  ArrowLeft,
  Users,
  Activity,
  Eye,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/auth-store';
import {
  useProctoringSocket,
  type CandidateEvent,
  type RiskScore,
} from '@/hooks/use-proctoring-socket';

// ── Types ─────────────────────────────────────────────────────

interface CandidateRow {
  attemptId: string;
  userId: string;
  email: string;
  riskScore: RiskScore;
  events: CandidateEvent[];
  lastActivity: string;
}

interface FlaggedAttempt {
  id: string;
  userId: string;
  user: { email: string; profile: Record<string, unknown> | null };
  test: { title: string };
  _count: { events: number };
  riskScore: RiskScore;
  startedAt: string;
  status: string;
}

// ── Risk Level Badge ──────────────────────────────────────────

function RiskBadge({ score }: { score: RiskScore }) {
  const colorMap: Record<string, string> = {
    critical: 'bg-red-500 text-white animate-pulse',
    high: 'bg-orange-500 text-white',
    medium: 'bg-amber-500 text-white',
    low: 'bg-green-500 text-white',
  };
  return (
    <Badge className={cn('text-xs font-bold', colorMap[score.level] ?? colorMap.low)}>
      <ShieldAlert className="h-3 w-3 mr-1" />
      {score.total}/100 — {score.level.toUpperCase()}
    </Badge>
  );
}

// ── Event Type Badge ──────────────────────────────────────────

function EventBadge({ type }: { type: string }) {
  const colors: Record<string, string> = {
    no_face_detected: 'bg-red-100 text-red-800 border border-red-200',
    multiple_faces: 'bg-red-100 text-red-800 border border-red-200',
    tab_switch: 'bg-orange-100 text-orange-800 border border-orange-200',
    fullscreen_exit: 'bg-orange-100 text-orange-800 border border-orange-200',
    window_blur: 'bg-amber-100 text-amber-800 border border-amber-200',
    copy_attempt: 'bg-yellow-100 text-yellow-800 border border-yellow-200',
    paste_attempt: 'bg-yellow-100 text-yellow-800 border border-yellow-200',
    keyboard_shortcut: 'bg-blue-100 text-blue-800 border border-blue-200',
    right_click: 'bg-gray-100 text-gray-800 border border-gray-200',
  };
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium', colors[type] ?? 'bg-gray-100 text-gray-700')}>
      {type.replace(/_/g, ' ')}
    </span>
  );
}

// ── Main Page ─────────────────────────────────────────────────

export default function MonitorPage() {
  const { id: testId } = useParams<{ id: string }>();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  // Candidates keyed by attemptId
  const [candidates, setCandidates] = useState<Map<string, CandidateRow>>(new Map());
  const [testTitle, setTestTitle] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [selectedAttempt, setSelectedAttempt] = useState<string | null>(null);

  // Handle live candidate events from Socket.io
  const handleCandidateEvent = useCallback((event: CandidateEvent) => {
    setCandidates((prev) => {
      const next = new Map(prev);
      const existing = next.get(event.attemptId);
      if (existing) {
        next.set(event.attemptId, {
          ...existing,
          riskScore: event.riskScore,
          events: [...existing.events, event].slice(-50), // Keep last 50 events
          lastActivity: event.timestamp,
        });
      } else {
        next.set(event.attemptId, {
          attemptId: event.attemptId,
          userId: event.userId,
          email: event.userId, // Will be resolved from initial fetch
          riskScore: event.riskScore,
          events: [event],
          lastActivity: event.timestamp,
        });
      }
      return next;
    });
  }, []);

  // Connect as admin watcher
  const { connected } = useProctoringSocket({
    adminTestId: testId,
    orgId: user?.orgId,
    enabled: !!testId && !!user?.orgId,
    onCandidateEvent: handleCandidateEvent,
  });

  // Load initial data: flagged attempts for this test
  useEffect(() => {
    if (!testId) return;

    const loadData = async () => {
      setLoading(true);
      try {
        // Get test info
        const { data: testData } = await apiClient.get(`/tests/${testId}`);
        setTestTitle(testData.data?.title ?? 'Unknown Test');

        // Get flagged attempts
        const { data: flaggedData } = await apiClient.get<{
          success: boolean;
          data: {
            data: FlaggedAttempt[];
            total: number;
          };
        }>('/proctoring/flagged?limit=100');

        const flagged = flaggedData.data?.data ?? [];
        const initial = new Map<string, CandidateRow>();
        for (const attempt of flagged) {
          initial.set(attempt.id, {
            attemptId: attempt.id,
            userId: attempt.userId,
            email: attempt.user.email,
            riskScore: attempt.riskScore,
            events: [],
            lastActivity: attempt.startedAt,
          });
        }
        setCandidates(initial);
      } catch (err) {
        console.error('Failed to load monitoring data:', err);
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [testId]);

  // Load events for a selected attempt
  const loadAttemptEvents = useCallback(async (attemptId: string) => {
    try {
      const { data } = await apiClient.get(`/proctoring/attempts/${attemptId}/events`);
      const events = (data.data ?? []) as Array<{ type: string; timestamp: string; data: unknown }>;
      setCandidates((prev) => {
        const next = new Map(prev);
        const existing = next.get(attemptId);
        if (existing) {
          next.set(attemptId, {
            ...existing,
            events: events.map((e) => ({
              attemptId,
              userId: existing.userId,
              type: e.type,
              timestamp: e.timestamp,
              riskScore: existing.riskScore,
            })),
          });
        }
        return next;
      });
    } catch (err) {
      console.error('Failed to load events:', err);
    }
  }, []);

  // Sort candidates by risk score descending
  const sortedCandidates = Array.from(candidates.values()).sort(
    (a, b) => b.riskScore.total - a.riskScore.total,
  );

  const selectedCandidate = selectedAttempt ? candidates.get(selectedAttempt) : null;

  // Stats
  const totalCandidates = candidates.size;
  const criticalCount = sortedCandidates.filter((c) => c.riskScore.level === 'critical').length;
  const highCount = sortedCandidates.filter((c) => c.riskScore.level === 'high').length;

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p className="animate-pulse text-muted-foreground">Loading monitoring dashboard…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card px-6 py-4 sticky top-0 z-30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <div>
              <h1 className="text-lg font-bold">Live Proctoring Monitor</h1>
              <p className="text-sm text-muted-foreground">{testTitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className={cn(
              'flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full',
              connected ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800',
            )}>
              <div className={cn('h-2 w-2 rounded-full', connected ? 'bg-green-500 animate-pulse' : 'bg-red-500')} />
              {connected ? 'Live' : 'Disconnected'}
            </div>
          </div>
        </div>
      </header>

      {/* Stats Row */}
      <div className="px-6 py-4 grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
              <Users className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{totalCandidates}</p>
              <p className="text-xs text-muted-foreground">Monitored</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-red-100 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-red-600">{criticalCount}</p>
              <p className="text-xs text-muted-foreground">Critical Risk</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-orange-100 flex items-center justify-center">
              <ShieldAlert className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-orange-600">{highCount}</p>
              <p className="text-xs text-muted-foreground">High Risk</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-green-100 flex items-center justify-center">
              <Activity className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">
                {connected ? 'LIVE' : 'OFF'}
              </p>
              <p className="text-xs text-muted-foreground">Socket Status</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="px-6 pb-6 flex gap-6">
        {/* Candidate List */}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase text-muted-foreground">Candidates</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => window.location.reload()}
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh
            </Button>
          </div>

          {sortedCandidates.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <Eye className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  No proctoring events yet. Candidates will appear here when the exam starts.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {sortedCandidates.map((candidate) => (
                <Card
                  key={candidate.attemptId}
                  className={cn(
                    'cursor-pointer transition-colors hover:bg-muted/50',
                    selectedAttempt === candidate.attemptId && 'ring-2 ring-primary',
                    candidate.riskScore.level === 'critical' && 'border-red-300 bg-red-50/50',
                    candidate.riskScore.level === 'high' && 'border-orange-300 bg-orange-50/30',
                  )}
                  onClick={() => {
                    setSelectedAttempt(candidate.attemptId);
                    void loadAttemptEvents(candidate.attemptId);
                  }}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{candidate.email}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {candidate.events.length} event{candidate.events.length !== 1 ? 's' : ''} •{' '}
                          Last: {new Date(candidate.lastActivity).toLocaleTimeString()}
                        </p>
                      </div>
                      <RiskBadge score={candidate.riskScore} />
                    </div>
                    {/* Event type summary */}
                    {candidate.riskScore.breakdown && Object.keys(candidate.riskScore.breakdown).length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {Object.entries(candidate.riskScore.breakdown).map(([type, weight]) => (
                          <span
                            key={type}
                            className="inline-flex items-center gap-1 text-[10px] bg-muted px-1.5 py-0.5 rounded"
                          >
                            {type.replace(/_/g, ' ')}
                            <span className="font-bold">+{weight}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Event Detail Panel */}
        <div className="w-96 shrink-0">
          <h2 className="text-sm font-semibold uppercase text-muted-foreground mb-3">Event Log</h2>
          {selectedCandidate ? (
            <Card className="h-[calc(100vh-280px)] flex flex-col">
              <div className="p-3 border-b">
                <p className="text-sm font-medium">{selectedCandidate.email}</p>
                <div className="mt-1">
                  <RiskBadge score={selectedCandidate.riskScore} />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {selectedCandidate.events.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    No events loaded. Events will appear live.
                  </p>
                ) : (
                  [...selectedCandidate.events].reverse().map((event, idx) => (
                    <div
                      key={`${event.timestamp}-${idx}`}
                      className="flex items-start gap-2 text-xs border-b border-dashed pb-2 last:border-0"
                    >
                      <span className="text-muted-foreground whitespace-nowrap shrink-0">
                        {new Date(event.timestamp).toLocaleTimeString()}
                      </span>
                      <EventBadge type={event.type} />
                    </div>
                  ))
                )}
              </div>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <Eye className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">
                  Select a candidate to view their event log
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
