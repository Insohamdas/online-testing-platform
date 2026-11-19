'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Card, CardContent, CardHeader, CardTitle, Button } from '@examforge/ui';
import { cn } from '@examforge/ui';
import {
  ArrowLeft, ArrowUpDown, ChevronDown, ChevronUp,
  Users, Target, Clock, Award, TrendingUp, TrendingDown,
  FileSpreadsheet, FileText, Loader2,
  type LucideIcon,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ScatterChart, Scatter, Cell, Legend, ReferenceLine,
} from 'recharts';

// Types
interface BasicStats {
  totalAttempts: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  passingRate: number;
  medianScore: number;
  standardDeviation: number;
  averageDuration: number;
}

interface ScoreDistItem {
  range: string;
  count: number;
}

interface TimeVsScorePoint {
  attemptId: string;
  candidateName: string;
  duration: number;
  score: number;
  passed: boolean;
}

interface CandidateRow {
  attemptId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  score: number;
  percentage: number;
  passed: boolean;
  duration: number;
  startedAt: string;
  submittedAt: string | null;
  questionsAnswered: number;
  correctAnswers: number;
}

interface QuestionHeatmapItem {
  questionId: string;
  order: number;
  sectionTitle: string;
  type: string;
  marks: number;
  correctPercentage: number;
  avgTimeTaken: number;
  totalAnswers: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

interface DetailedAnalytics {
  testId: string;
  testTitle: string;
  testTimeLimit: number | null;
  passingScore: number | null;
  totalQuestions: number;
  totalMarks: number;
  basicStats: BasicStats;
  scoreDistribution: ScoreDistItem[];
  timeVsScore: TimeVsScorePoint[];
  candidates: CandidateRow[];
  questionHeatmap: QuestionHeatmapItem[];
}

type SortKey = keyof CandidateRow;
type SortDir = 'asc' | 'desc';

export default function TestAnalyticsPage() {
  const params = useParams();
  const router = useRouter();
  const testId = params.id as string;

  const [sortKey, setSortKey] = useState<SortKey>('percentage');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [showAllCandidates, setShowAllCandidates] = useState(false);

  const { data, isLoading, error } = useQuery<DetailedAnalytics>({
    queryKey: ['analytics', 'detailed', testId],
    queryFn: async () => {
      const res = await apiClient.get<{ data: DetailedAnalytics }>(`/analytics/tests/${testId}/detailed`);
      return res.data.data;
    },
    enabled: !!testId,
  });

  const sortedCandidates = useMemo(() => {
    if (!data?.candidates) return [];
    const sorted = [...data.candidates].sort((a, b) => {
      const aVal = a[sortKey];
      const bVal = b[sortKey];
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
      }
      if (typeof aVal === 'boolean' && typeof bVal === 'boolean') {
        return sortDir === 'asc' ? (aVal ? 1 : -1) - (bVal ? 1 : -1) : (bVal ? 1 : -1) - (aVal ? 1 : -1);
      }
      return 0;
    });
    return showAllCandidates ? sorted : sorted.slice(0, 10);
  }, [data?.candidates, sortKey, sortDir, showAllCandidates]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}m ${s}s`;
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-64 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-muted-foreground">Failed to load analytics</p>
          <button onClick={() => router.back()} className="mt-4 text-primary hover:underline">
            Go back
          </button>
        </div>
      </div>
    );
  }

  const { basicStats, scoreDistribution, timeVsScore, questionHeatmap } = data;

  // Export mutations
  const exportExcel = useMutation({
    mutationFn: () => apiClient.post(`/exports/tests/${testId}/excel`),
    onSuccess: () => {
      alert('Excel export queued! You will receive an email when ready.');
    },
    onError: () => {
      alert('Failed to queue export. Please try again.');
    },
  });

  const exportPdf = useMutation({
    mutationFn: () => apiClient.post(`/exports/tests/${testId}/pdf`),
    onSuccess: () => {
      alert('PDF export queued! You will receive an email when ready.');
    },
    onError: () => {
      alert('Failed to queue export. Please try again.');
    },
  });

  return (
    <div className="p-6 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/tests" className="p-2 hover:bg-muted rounded-md">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">{data.testTitle}</h1>
            <p className="text-sm text-muted-foreground">
              {data.totalQuestions} questions • {data.totalMarks} marks
              {data.testTimeLimit && ` • ${data.testTimeLimit} min`}
            </p>
          </div>
        </div>

        {/* Export Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportExcel.mutate()}
            disabled={exportExcel.isPending}
          >
            {exportExcel.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 mr-2" />
            )}
            Export Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportPdf.mutate()}
            disabled={exportPdf.isPending}
          >
            {exportPdf.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <FileText className="h-4 w-4 mr-2" />
            )}
            Export PDF
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Attempts" value={basicStats.totalAttempts} />
        <StatCard icon={Target} label="Avg Score" value={`${basicStats.averageScore}%`} />
        <StatCard
          icon={basicStats.passingRate >= 50 ? TrendingUp : TrendingDown}
          label="Pass Rate"
          value={`${basicStats.passingRate}%`}
          valueClass={basicStats.passingRate >= 50 ? 'text-green-600' : 'text-red-500'}
        />
        <StatCard icon={Clock} label="Avg Duration" value={formatDuration(basicStats.averageDuration)} />
        <StatCard icon={Award} label="Highest" value={`${basicStats.highestScore}%`} valueClass="text-green-600" />
        <StatCard icon={Award} label="Lowest" value={`${basicStats.lowestScore}%`} valueClass="text-red-500" />
        <StatCard icon={Target} label="Median" value={`${basicStats.medianScore}%`} />
        <StatCard icon={TrendingUp} label="Std Dev" value={`${basicStats.standardDeviation}`} />
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Score Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Score Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={scoreDistribution} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, fontSize: 12 }}
                  formatter={(val: number) => [`${val} candidates`, 'Count']}
                />
                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Time vs Score Scatter */}
        <Card>
          <CardHeader>
            <CardTitle>Time vs Score</CardTitle>
          </CardHeader>
          <CardContent>
            {timeVsScore.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-muted-foreground">
                No data available
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <ScatterChart margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    dataKey="duration"
                    name="Duration"
                    unit=" min"
                    tick={{ fontSize: 11 }}
                    label={{ value: 'Duration (min)', position: 'bottom', fontSize: 11, offset: -5 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="score"
                    name="Score"
                    unit="%"
                    domain={[0, 100]}
                    tick={{ fontSize: 11 }}
                    label={{ value: 'Score (%)', angle: -90, position: 'insideLeft', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, fontSize: 12 }}
                    formatter={(val: number, name: string) => [
                      name === 'Duration' ? `${val} min` : `${val}%`,
                      name,
                    ]}
                    labelFormatter={(_, payload) => payload[0]?.payload?.candidateName || ''}
                  />
                  {data.passingScore && (
                    <ReferenceLine
                      y={data.passingScore}
                      stroke="#22c55e"
                      strokeDasharray="5 5"
                      label={{ value: `Pass: ${data.passingScore}%`, fontSize: 10, fill: '#22c55e' }}
                    />
                  )}
                  <Scatter name="Candidates" data={timeVsScore}>
                    {timeVsScore.map((entry, idx) => (
                      <Cell key={idx} fill={entry.passed ? '#22c55e' : '#ef4444'} />
                    ))}
                  </Scatter>
                  <Legend
                    payload={[
                      { value: 'Passed', type: 'circle', color: '#22c55e' },
                      { value: 'Failed', type: 'circle', color: '#ef4444' },
                    ]}
                  />
                </ScatterChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Question Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle>Question Difficulty Heatmap</CardTitle>
        </CardHeader>
        <CardContent>
          {questionHeatmap.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No question data</p>
          ) : (
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(80px, 1fr))` }}>
              {questionHeatmap.map((q) => {
                const bgColor = q.difficulty === 'easy'
                  ? 'bg-green-100 dark:bg-green-900/30 border-green-300'
                  : q.difficulty === 'medium'
                  ? 'bg-yellow-100 dark:bg-yellow-900/30 border-yellow-300'
                  : 'bg-red-100 dark:bg-red-900/30 border-red-300';
                const textColor = q.difficulty === 'easy'
                  ? 'text-green-700 dark:text-green-300'
                  : q.difficulty === 'medium'
                  ? 'text-yellow-700 dark:text-yellow-300'
                  : 'text-red-700 dark:text-red-300';
                return (
                  <div
                    key={q.questionId}
                    className={cn('p-3 rounded-lg border text-center', bgColor)}
                    title={`${q.sectionTitle} - Q${q.order}\n${q.type}\nCorrect: ${q.correctPercentage}%\nAvg Time: ${q.avgTimeTaken}s`}
                  >
                    <div className="text-xs text-muted-foreground mb-1">Q{q.order}</div>
                    <div className={cn('text-lg font-bold', textColor)}>{Math.round(q.correctPercentage)}%</div>
                    <div className="text-[10px] text-muted-foreground mt-1">{q.avgTimeTaken}s</div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex items-center gap-4 mt-4 justify-center text-xs">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-green-100 border border-green-300" />
              <span>Easy (≥70%)</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-yellow-100 border border-yellow-300" />
              <span>Medium (40-70%)</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded bg-red-100 border border-red-300" />
              <span>Hard (&lt;40%)</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Candidates Table */}
      <Card>
        <CardHeader>
          <CardTitle>Candidate Results</CardTitle>
        </CardHeader>
        <CardContent>
          {data.candidates.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No candidates yet</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <SortableHeader label="Name" sortKey="candidateName" currentKey={sortKey} dir={sortDir} onSort={toggleSort} />
                      <SortableHeader label="Email" sortKey="candidateEmail" currentKey={sortKey} dir={sortDir} onSort={toggleSort} />
                      <SortableHeader label="Score" sortKey="percentage" currentKey={sortKey} dir={sortDir} onSort={toggleSort} />
                      <SortableHeader label="Status" sortKey="passed" currentKey={sortKey} dir={sortDir} onSort={toggleSort} />
                      <SortableHeader label="Duration" sortKey="duration" currentKey={sortKey} dir={sortDir} onSort={toggleSort} />
                      <SortableHeader label="Correct" sortKey="correctAnswers" currentKey={sortKey} dir={sortDir} onSort={toggleSort} />
                      <SortableHeader label="Submitted" sortKey="submittedAt" currentKey={sortKey} dir={sortDir} onSort={toggleSort} />
                    </tr>
                  </thead>
                  <tbody>
                    {sortedCandidates.map((c) => (
                      <tr key={c.attemptId} className="border-b hover:bg-muted/50">
                        <td className="py-3 px-2 font-medium">{c.candidateName}</td>
                        <td className="py-3 px-2 text-muted-foreground">{c.candidateEmail}</td>
                        <td className="py-3 px-2">
                          <span className={cn('font-semibold', c.passed ? 'text-green-600' : 'text-red-500')}>
                            {c.percentage}%
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-xs font-medium',
                              c.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700',
                            )}
                          >
                            {c.passed ? 'Passed' : 'Failed'}
                          </span>
                        </td>
                        <td className="py-3 px-2">{formatDuration(c.duration)}</td>
                        <td className="py-3 px-2">
                          {c.correctAnswers}/{c.questionsAnswered}
                        </td>
                        <td className="py-3 px-2 text-muted-foreground">
                          {c.submittedAt ? new Date(c.submittedAt).toLocaleDateString() : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.candidates.length > 10 && (
                <button
                  onClick={() => setShowAllCandidates(!showAllCandidates)}
                  className="mt-4 text-sm text-primary hover:underline flex items-center gap-1 mx-auto"
                >
                  {showAllCandidates ? (
                    <>Show Less <ChevronUp className="h-4 w-4" /></>
                  ) : (
                    <>Show All ({data.candidates.length}) <ChevronDown className="h-4 w-4" /></>
                  )}
                </button>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  valueClass,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  valueClass?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={cn('text-xl font-bold', valueClass)}>{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function SortableHeader({
  label,
  sortKey,
  currentKey,
  dir,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  currentKey: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
}) {
  const active = currentKey === sortKey;
  return (
    <th
      onClick={() => onSort(sortKey)}
      className="py-3 px-2 text-left font-medium text-muted-foreground cursor-pointer hover:text-foreground select-none"
    >
      <div className="flex items-center gap-1">
        {label}
        {active ? (
          dir === 'asc' ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-30" />
        )}
      </div>
    </th>
  );
}
