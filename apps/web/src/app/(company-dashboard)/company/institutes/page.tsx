'use client';

import { useState } from 'react';
import {
  useInstitutes,
  useCreateInstitute,
  useSuspendInstitute,
  useReactivateInstitute,
} from '@/hooks/use-company';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Badge,
} from '@examforge/ui';
import { Plus, Search, Building2, Users, FileText, Ban, CheckCircle } from 'lucide-react';

export default function InstitutesPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { data, isLoading } = useInstitutes({ page, limit: 10, search: search || undefined });
  const createInstitute = useCreateInstitute();
  const suspendInstitute = useSuspendInstitute();
  const reactivateInstitute = useReactivateInstitute();

  const [newInstitute, setNewInstitute] = useState({
    name: '',
    adminEmail: '',
    adminName: '',
    plan: 'FREE',
    maxTeachers: 5,
    maxTests: 10,
  });

  const handleCreate = () => {
    createInstitute.mutate(newInstitute, {
      onSuccess: () => {
        setShowCreateModal(false);
        setNewInstitute({
          name: '',
          adminEmail: '',
          adminName: '',
          plan: 'FREE',
          maxTeachers: 5,
          maxTests: 10,
        });
      },
    });
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'PENDING':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'SUSPENDED':
        return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'EXPIRED':
        return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
      default:
        return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Institutes</h1>
          <p className="text-slate-400 mt-1">Manage all institutes on the platform</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Institute
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
        <Input
          placeholder="Search institutes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-slate-800 border-slate-700 text-white placeholder:text-slate-500"
        />
      </div>

      {/* Institutes List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
        </div>
      ) : (
        <div className="grid gap-4">
          {data?.data?.map((institute) => (
            <Card key={institute.id} className="bg-slate-800 border-slate-700">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-slate-700 rounded-lg">
                      <Building2 className="h-6 w-6 text-blue-400" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-white">{institute.name}</h3>
                      <p className="text-sm text-slate-400">/{institute.slug}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="flex items-center gap-1 text-sm text-slate-400">
                          <Users className="h-4 w-4" />
                          {institute._count?.users ?? 0} teachers
                        </span>
                        <span className="flex items-center gap-1 text-sm text-slate-400">
                          <FileText className="h-4 w-4" />
                          {institute._count?.tests ?? 0} tests
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge className={statusColor(institute.status)}>{institute.status}</Badge>
                    <Badge variant="outline" className="border-slate-600 text-slate-400">
                      {institute.plan}
                    </Badge>
                    {institute.status === 'ACTIVE' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                        onClick={() => suspendInstitute.mutate(institute.id)}
                      >
                        <Ban className="h-4 w-4 mr-1" />
                        Suspend
                      </Button>
                    ) : institute.status === 'SUSPENDED' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-green-500/50 text-green-400 hover:bg-green-500/10"
                        onClick={() => reactivateInstitute.mutate(institute.id)}
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Reactivate
                      </Button>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {(!data?.data || data.data.length === 0) && (
            <Card className="bg-slate-800 border-slate-700">
              <CardContent className="p-12 text-center">
                <Building2 className="h-12 w-12 text-slate-600 mx-auto mb-4" />
                <p className="text-slate-400">No institutes found</p>
                <Button className="mt-4" onClick={() => setShowCreateModal(true)}>
                  Create your first institute
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
            className="border-slate-600 text-slate-300"
          >
            Previous
          </Button>
          <span className="flex items-center px-3 text-slate-400">
            Page {page} of {data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= data.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="border-slate-600 text-slate-300"
          >
            Next
          </Button>
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md bg-slate-800 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white">Create New Institute</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-300">Institute Name</label>
                <Input
                  placeholder="Acme University"
                  value={newInstitute.name}
                  onChange={(e) => setNewInstitute({ ...newInstitute, name: e.target.value })}
                  className="mt-1 bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-300">Admin Name</label>
                <Input
                  placeholder="John Doe"
                  value={newInstitute.adminName}
                  onChange={(e) => setNewInstitute({ ...newInstitute, adminName: e.target.value })}
                  className="mt-1 bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-300">Admin Email</label>
                <Input
                  type="email"
                  placeholder="admin@university.edu"
                  value={newInstitute.adminEmail}
                  onChange={(e) => setNewInstitute({ ...newInstitute, adminEmail: e.target.value })}
                  className="mt-1 bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-300">Plan</label>
                  <select
                    value={newInstitute.plan}
                    onChange={(e) => setNewInstitute({ ...newInstitute, plan: e.target.value })}
                    className="mt-1 w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded-md text-white"
                  >
                    <option value="FREE">Free</option>
                    <option value="STARTER">Starter</option>
                    <option value="PRO">Pro</option>
                    <option value="ENTERPRISE">Enterprise</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-300">Max Teachers</label>
                  <Input
                    type="number"
                    value={newInstitute.maxTeachers}
                    onChange={(e) =>
                      setNewInstitute({ ...newInstitute, maxTeachers: parseInt(e.target.value) || 5 })
                    }
                    className="mt-1 bg-slate-700 border-slate-600 text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setShowCreateModal(false)}
                  className="border-slate-600 text-slate-300"
                >
                  Cancel
                </Button>
                <Button onClick={handleCreate} isLoading={createInstitute.isPending}>
                  Create Institute
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
