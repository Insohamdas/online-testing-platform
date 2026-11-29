'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';
import { getApiErrorMessage } from '@/lib/api-error';
import { Button, Card, CardContent, CardHeader, CardTitle } from '@examora/ui';
import {
  ArrowLeft,
  Award,
  Clock,
  FileSpreadsheet,
  FileText,
  Loader2,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CandidateResultsTable,
  QuestionHeatmapCard,
  StatCard,
  formatDurationSeconds,
  type CandidateRow,
  type QuestionHeatmapItem,
  type SortDir,
  type SortKey,
} from '@/components/analytics/test-analytics-widgets';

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

  const exportExcel = useMutation({
    mutationFn: () => apiClient.post(`/exports/tests/${testId}/excel`),
    onSuccess: () => toast.success('Excel export queued! You will receive an email when ready.'),
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, 'Failed to queue export. Please try again.')),
  });

  const exportPdf = useMutation({
    mutationFn: () => apiClient.post(`/exports/tests/${testId}/pdf`),
    onSuccess: () => toast.success('PDF export queued! You will receive an email when ready.'),
    onError: (err: unknown) => toast.error(getApiErrorMessage(err, 'Failed to queue export. Please try again.')),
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
        return sortDir === 'asc' ? Number(aVal) - Number(bVal) : Number(bVal) - Number(aVal);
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

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="h-8 w-64 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (Boolean(error) || !data) {
    return (
      <div className="p-6">
        <div className="text-center py-12">
          <p className="text-muted-foreground">Failed to load analytics</p>
          <button type="button" onClick={() => router.back()} className="mt-4 text-primary hover:underline">
            Go back
          </button>
        </div>
      </div>
    );
  }

  const { basicStats, scoreDistribution, timeVsScore, questionHeatmap } = data;

  return (
    <div className="p-6 space-y-8">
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

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => exportExcel.mutate()} disabled={exportExcel.isPending}>
            {exportExcel.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 mr-2" />
            )}
            Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportPdf.mutate()} disabled={exportPdf.isPending}>
            {exportPdf.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <FileText className="h-4 w-4 mr-2" />
            )}
            Export PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Attempts" value={basicStats.totalAttempts} />
        <StatCard icon={Target} label="Avg Score" value={`${basicStats.averageScore}%`} />
        <StatCard
          icon={basicStats.passingRate >= 50 ? TrendingUp : TrendingDown}
          label="Pass Rate"
          value={`${basicStats.passingRate}%`}
          valueClass={basicStats.passingRate >= 50 ? 'text-green-600' : 'text-red-500'}
        />
        <StatCard icon={Clock} label="Avg Duration" value={formatDurationSeconds(basicStats.averageDuration)} />
        <StatCard icon={Award} label="Highest" value={`${basicStats.highestScore}%`} valueClass="text-green-600" />
        <StatCard icon={Award} label="Lowest" value={`${basicStats.lowestScore}%`} valueClass="text-red-500" />
        <StatCard icon={Target} label="Median" value={`${basicStats.medianScore}%`} />
        <StatCard icon={TrendingUp} label="Std Dev" value={`${basicStats.standardDeviation}`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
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

        <Card>
          <CardHeader>
            <CardTitle>Time vs Score</CardTitle>
          </CardHeader>
          <CardContent>
            {timeVsScore.length === 0 ? (
              <div className="h-[280px] flex items-center justify-center text-muted-foreground">No data available</div>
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
                    labelFormatter={(_, payload) => {
                      const entry = payload[0]?.payload as TimeVsScorePoint | undefined;
                      return entry?.candidateName ?? '';
                    }}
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

      <QuestionHeatmapCard items={questionHeatmap} />

      <CandidateResultsTable
        candidates={sortedCandidates}
        totalCount={data.candidates.length}
        sortKey={sortKey}
        sortDir={sortDir}
        showAll={showAllCandidates}
        onSort={toggleSort}
        onToggleShowAll={() => setShowAllCandidates((prev) => !prev)}
      />
    </div>
  );
}
