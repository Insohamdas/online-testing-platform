'use client';

import { useCompanyDashboard } from '@/hooks/use-company';
import { Card, CardContent, CardHeader, CardTitle } from '@examforge/ui';
import { Building2, Users, FileText, GraduationCap, Activity, BarChart3 } from 'lucide-react';

export default function CompanyDashboardPage() {
  const { data: stats, isLoading } = useCompanyDashboard();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <p className="text-slate-400 mt-1">Overview of your platform</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total Institutes</CardTitle>
            <Building2 className="h-5 w-5 text-blue-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{stats?.totalInstitutes ?? 0}</div>
            <p className="text-xs text-slate-500 mt-1">
              {stats?.activeInstitutes ?? 0} active
            </p>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total Teachers</CardTitle>
            <Users className="h-5 w-5 text-green-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{stats?.totalTeachers ?? 0}</div>
            <p className="text-xs text-slate-500 mt-1">Across all institutes</p>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total Tests</CardTitle>
            <FileText className="h-5 w-5 text-purple-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{stats?.totalTests ?? 0}</div>
            <p className="text-xs text-slate-500 mt-1">Published tests</p>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total Students</CardTitle>
            <GraduationCap className="h-5 w-5 text-yellow-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{stats?.totalStudents ?? 0}</div>
            <p className="text-xs text-slate-500 mt-1">Registered students</p>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total Attempts</CardTitle>
            <Activity className="h-5 w-5 text-red-400" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{stats?.totalAttempts ?? 0}</div>
            <p className="text-xs text-slate-500 mt-1">All time</p>
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Institutes by Plan</CardTitle>
            <BarChart3 className="h-5 w-5 text-cyan-400" />
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {stats?.institutesByPlan &&
                Object.entries(stats.institutesByPlan).map(([plan, count]) => (
                  <div key={plan} className="flex justify-between text-sm">
                    <span className="text-slate-400">{plan}</span>
                    <span className="text-white font-medium">{count}</span>
                  </div>
                ))}
              {(!stats?.institutesByPlan || Object.keys(stats.institutesByPlan).length === 0) && (
                <p className="text-slate-500 text-sm">No data</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="bg-slate-800 border-slate-700">
        <CardHeader>
          <CardTitle className="text-white">Recent Activity (Last 30 Days)</CardTitle>
        </CardHeader>
        <CardContent>
          {stats?.recentActivity && stats.recentActivity.length > 0 ? (
            <div className="h-40 flex items-end gap-1">
              {stats.recentActivity.map((day, i) => {
                const maxCount = Math.max(...stats.recentActivity.map((d) => d.count), 1);
                const height = (day.count / maxCount) * 100;
                return (
                  <div
                    key={i}
                    className="flex-1 bg-blue-500 rounded-t"
                    style={{ height: `${Math.max(height, 4)}%` }}
                    title={`${day.date}: ${day.count} attempts`}
                  />
                );
              })}
            </div>
          ) : (
            <p className="text-slate-500 text-center py-8">No recent activity</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
