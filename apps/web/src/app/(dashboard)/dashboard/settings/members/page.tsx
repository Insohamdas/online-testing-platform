'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { getUserDisplayName } from '@/lib/user-display';
import { Button, Badge, Card, CardContent, CardHeader, CardTitle, Input } from '@examora/ui';
import { toast } from 'sonner';
import { UserRole } from '@examora/shared-types';
import type { User } from '@examora/shared-types';
import { Trash2 } from 'lucide-react';

interface PaginatedUsers { data: User[]; total: number }

export default function MembersPage() {
  const qc = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState('');
  const { data } = useQuery<PaginatedUsers>({ queryKey: ['members'], queryFn: async () => (await apiClient.get<{ data: PaginatedUsers }>('/org/members')).data.data });
  const changeRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: string }) => apiClient.put(`/org/members/${id}/role`, { role }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['members'] }); toast.success('Role updated'); },
    onError: () => toast.error('Failed to update role'),
  });
  const removeMember = useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/org/members/${id}`),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['members'] }); toast.success('Removed'); },
    onError: () => toast.error('Failed to remove member'),
  });

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Members</h1>
      <Card>
        <CardHeader><CardTitle>Invite</CardTitle></CardHeader>
        <CardContent className="flex gap-2">
          <Input type="email" placeholder="colleague@company.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
          <Button onClick={() => { toast.info(`Invitation to ${inviteEmail} queued`); setInviteEmail(''); }}>Invite</Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Team ({data?.total ?? 0})</CardTitle></CardHeader>
        <CardContent className="divide-y">
          {(data?.data ?? []).map((user: User) => (
            <div key={user.id} className="flex items-center justify-between py-3 gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{getUserDisplayName(user, user.email)}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
              <div className="flex items-center gap-2">
                {user.role === UserRole.INSTITUTE_ADMIN ? <Badge>Admin</Badge> : (
                  <select className="text-xs border rounded px-2 py-1" value={user.role} onChange={(e) => changeRole.mutate({ id: user.id, role: e.target.value })}>
                    {[UserRole.INSTITUTE_ADMIN, UserRole.TEACHER].map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
                  </select>
                )}
                {user.role !== UserRole.INSTITUTE_ADMIN && <button onClick={() => { if (confirm('Remove?')) removeMember.mutate(user.id); }} className="text-destructive"><Trash2 className="h-4 w-4" /></button>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
