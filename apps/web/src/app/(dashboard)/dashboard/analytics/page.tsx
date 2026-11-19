'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Card, CardContent, CardHeader, CardTitle } from '@examforge/ui';
import { useTests } from '@/hooks/use-tests';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, AreaChart, Area } from 'recharts';
import { ArrowRight, TrendingUp, Users, FileText, Target, type LucideIcon } from 'lucide-react';

interface OrgOverview {
  totalTests: number;
  totalCandidates: number;
  totalAttempts: number;
  passRate: number;
  avgScore: number;
  activityLast30Days: Array<{ date: string; attempts: number }>;
  activityLast90Days: Array<{ date: string; attempts: number }>;
}
interface TestAnalytics {
  totalAttempts: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  passingRate: number;
  averageDuration: number;
  scoreDistribution: Array<{ range: string; count: number }>;
}

export default function AnalyticsPage() {
  const [selectedTestId, setSelectedTestId] = useState('');
  const [activityRange, setActivityRange] = useState<30 | 90>(30);
  const { data: testsData } = useTests({ limit: 100 });
  const { data: overview } = useQuery<OrgOverview>({
    queryKey: ['analytics', 'overview'],
    queryFn: async () => (await apiClient.get<{ data: OrgOverview }>('/analytics/org/overview')).data.data,
  });
  const { data: testAnalytics } = useQuery<TestAnalytics>({
    queryKey: ['analytics', 'test', selectedTestId],
    queryFn: async () => (await apiClient.get<{ data: TestAnalytics }>(`/analytics/tests/${selectedTestId}`)).data.data,
    enabled: !!selectedTestId,
  });

  const activityData = activityRange === 30 ? overview?.activityLast30Days : overview?.activityLast90Days;

  return (
    <div className="p-6 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Analytics</h1>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={FileText} label="Total Tests" value={overview?.totalTests ?? 0} />
        <StatCard icon={Users} label="Candidates" value={overview?.totalCandidates ?? 0} />
        <StatCard icon={Target} label="Total Attempts" value={overview?.totalAttempts ?? 0} />
        <StatCard
          icon={TrendingUp}
          label="Avg Score"
          value={`${overview?.avgScore ?? 0}%`}
          valueClass={(overview?.avgScore ?? 0) >= 50 ? 'text-green-600' : 'text-red-500'}
        />
      </div>

      {/* Activity Chart */}
      {activityData && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Activity Over Time</CardTitle>
            <div className="flex gap-1 text-xs">
              <button
                onClick={() => setActivityRange(30)}
                className={`px-3 py-1 rounded-md transition-colors ${activityRange === 30 ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              >
                30 Days
              </button>
              <button
                onClick={() => setActivityRange(90)}
                className={`px-3 py-1 rounded-md transition-colors ${activityRange === 90 ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
              >
                90 Days
              </button>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={activityData}>
                <defs>
                  <linearGradient id="colorAttempts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v: string) => v.slice(5)} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, fontSize: 12 }}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                <Area
                  type="monotone"
                  dataKey="attempts"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorAttempts)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Test Analytics Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-semibold">Test Analytics</h2>
          <select
            className="border rounded-md px-3 py-1.5 text-sm bg-background"
            value={selectedTestId}
            onChange={(e) => setSelectedTestId(e.target.value)}
          >
            <option value="">Select a test…</option>
            {(testsData?.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
          {selectedTestId && (
            <Link
              href={`/dashboard/tests/${selectedTestId}/analytics`}
              className="text-sm text-primary hover:underline flex items-center gap-1"
            >
              View detailed analytics <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>

        {selectedTestId && testAnalytics && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { l: 'Attempts', v: testAnalytics.totalAttempts },
                { l: 'Avg Score', v: `${testAnalytics.averageScore}%` },
                { l: 'Pass Rate', v: `${testAnalytics.passingRate}%` },
                { l: 'Highest', v: `${testAnalytics.highestScore}%` },
                { l: 'Lowest', v: `${testAnalytics.lowestScore}%` },
                { l: 'Avg Duration', v: `${Math.round(testAnalytics.averageDuration / 60)}m` },
              ].map((s) => (
                <Card key={s.l}>
                  <CardContent className="p-3">
                    <p className="text-xs text-muted-foreground">{s.l}</p>
                    <p className="text-lg font-bold">{s.v}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Score Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={testAnalytics.scoreDistribution}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="range" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Quick Links to Tests */}
      {(testsData?.data?.length ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Test Analytics Quick Links</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(testsData?.data ?? []).slice(0, 9).map((test) => (
                <Link
                  key={test.id}
                  href={`/dashboard/tests/${test.id}/analytics`}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors group"
                >
                  <span className="font-medium truncate">{test.title}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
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
          <p className={`text-xl font-bold ${valueClass ?? ''}`}>{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}
