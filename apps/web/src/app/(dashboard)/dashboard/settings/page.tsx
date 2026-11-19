'use client';

import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Button, Input, Card, CardContent, CardHeader, CardTitle } from '@examforge/ui';
import { toast } from 'sonner';
import type { Organization } from '@examforge/shared-types';

export default function SettingsPage() {
  const qc = useQueryClient();
  const { data: org } = useQuery<Organization>({ queryKey: ['org'], queryFn: async () => (await apiClient.get<{ data: Organization }>('/org/me')).data.data });
  const [name, setName] = useState('');
  useEffect(() => { if (org?.name) setName(org.name); }, [org?.name]);
  const updateOrg = useMutation({
    mutationFn: async () => apiClient.put('/org/me', { name }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['org'] }); toast.success('Settings saved'); },
  });
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card>
        <CardHeader><CardTitle>Organization</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1"><label className="text-sm font-medium">Organization Name</label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1"><label className="text-sm font-medium">Slug</label><Input value={org?.slug ?? ''} disabled className="bg-muted" /></div>
          <div className="space-y-1"><label className="text-sm font-medium">Plan</label><Input value={org?.plan ?? ''} disabled className="bg-muted capitalize" /></div>
          <Button onClick={() => updateOrg.mutate()} isLoading={updateOrg.isPending}>Save Changes</Button>
        </CardContent>
      </Card>
    </div>
  );
}
