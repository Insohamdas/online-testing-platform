'use client';

import { useCompanyAuthStore } from '@/store/company-auth-store';
import { Card, CardContent, CardHeader, CardTitle } from '@examforge/ui';

export default function CompanySettingsPage() {
  const { admin } = useCompanyAuthStore();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Settings</h1>
        <p className="text-slate-400 mt-1">Manage your company admin account</p>
      </div>

      <Card className="bg-slate-800 border-slate-700">
        <CardHeader>
          <CardTitle className="text-white">Account Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-400">Name</label>
            <p className="text-white">{admin?.name}</p>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-400">Email</label>
            <p className="text-white">{admin?.email}</p>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-400">Role</label>
            <p className="text-white">{admin?.isSuperAdmin ? 'Super Admin' : 'Admin'}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
