'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Card, CardContent, CardHeader, CardTitle } from '@examforge/ui';
import { Button } from '@examforge/ui';
import { Badge } from '@examforge/ui';
import { cn } from '@examforge/ui';
import { FileText, Users, TrendingUp, Award, Plus, ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/store/auth-store';
import { formatDate } from '@examforge/ui';
import type { Test } from '@examforge/shared-types';

interface OrgOverview {
  totalTests: number;
  totalCandidates: number;
  totalAttempts: number;
  passRate: number;
  avgScore: number;
  activityLast30Days: Array<{ date: string; attempts: number }>;
}

interface PaginatedTests { data: Test[]; total: number }

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { data: overview } = useQuery<OrgOverview>({
    queryKey: ['analytics', 'overview'],
    queryFn: async () => {
      const { data } = await apiClient.get<{ success: boolean; data: OrgOverview }>('/analytics/org/overview');
      return data.data;
    },
  });
  const { data: testsData } = useQuery<PaginatedTests>({
    queryKey: ['tests', { page: 1, limit: 5 }],
    queryFn: async () => {
      const { data } = await apiClient.get<{ success: boolean; data: PaginatedTests }>('/tests?page=1&limit=5');
      return data.data;
    },
  });

  const stats = [
    { label: 'Total Tests', value: overview?.totalTests ?? 0, icon: FileText, color: 'text-violet-600' },
    { label: 'Candidates', value: overview?.totalCandidates ?? 0, icon: Users, color: 'text-blue-600' },
    { label: 'Total Attempts', value: overview?.totalAttempts ?? 0, icon: TrendingUp, color: 'text-green-600' },
    { label: 'Pass Rate', value: `${overview?.passRate ?? 0}%`, icon: Award, color: 'text-amber-600' },
  ];

  const profile = user?.profile as Record<string, string> | null;
  const displayName = profile?.['name'] ?? user?.email?.split('@')[0] ?? 'there';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Good morning, {displayName} 👋</h1>
          <p className="text-muted-foreground">Here&apos;s what&apos;s happening in your workspace</p>
        </div>
        <Link href="/dashboard/tests/new">
          <Button><Plus className="h-4 w-4 mr-2" /> New Test</Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
              <stat.icon className={cn('h-4 w-4', stat.color)} />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Tests */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Tests</CardTitle>
          <Link href="/dashboard/tests">
            <Button variant="ghost" size="sm">View all <ArrowRight className="ml-2 h-3 w-3" /></Button>
          </Link>
        </CardHeader>
        <CardContent>
          {!testsData?.data?.length ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No tests yet</p>
              <Link href="/dashboard/tests/new"><Button size="sm" className="mt-3">Create your first test</Button></Link>
            </div>
          ) : (
            <div className="space-y-3">
              {testsData.data.map((test) => (
                <Link key={test.id} href={`/dashboard/tests/${test.id}/edit`}>
                  <div className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors cursor-pointer">
                    <div>
                      <p className="font-medium">{test.title}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(test.createdAt)}</p>
                    </div>
                    <Badge variant={test.isPublished ? 'success' : 'secondary'}>
                      {test.isPublished ? 'Published' : 'Draft'}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
