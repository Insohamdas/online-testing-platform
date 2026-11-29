'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Plus, Search, MoreHorizontal, Pencil, Trash2, Send, BarChart2, ExternalLink, Copy } from 'lucide-react';
import { Button, Input, Badge, Card, CardContent } from '@examora/ui';
import { useTests, useDeleteTest, usePublishTest } from '@/hooks/use-tests';
import { formatDate } from '@examora/ui';
import { toast } from 'sonner';
import type { Test } from '@examora/shared-types';

export default function TestsPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, isLoading } = useTests({ page, limit: 10, search });
  const { mutate: deleteTest } = useDeleteTest();
  const { mutate: publishTest } = usePublishTest();
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tests</h1>
        <Link href="/dashboard/tests/new">
          <Button><Plus className="h-4 w-4 mr-2" /> New Test</Button>
        </Link>
      </div>
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search tests…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>
      {isLoading ? (
        <div className="grid gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      ) : !data?.data?.length ? (
        <div className="text-center py-16 text-muted-foreground">
          <p>No tests found</p>
          <Link href="/dashboard/tests/new"><Button size="sm" className="mt-3">Create a test</Button></Link>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {data.data.map((test: Test) => (
              <Card key={test.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium truncate">{test.title}</p>
                      <Badge variant={test.isPublished ? 'success' : 'secondary'}>
                        {test.isPublished ? 'Published' : 'Draft'}
                      </Badge>
                      {test.isPublished && test.accessCode && (
                        <Badge variant="outline" className="font-mono text-xs">
                          Code: {test.accessCode}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {test.timeLimitMinutes ? `${test.timeLimitMinutes} min • ` : ''}Created {formatDate(test.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    {test.isPublished && (
                      <Link href={`/exam/${test.accessCode ?? test.id}`} target="_blank">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="h-3.5 w-3.5 mr-1.5" /> Take Test
                        </Button>
                      </Link>
                    )}
                    <div className="relative">
                      <button
                        onClick={() => setOpenMenu(openMenu === test.id ? null : test.id)}
                        className="p-2 rounded-md hover:bg-muted"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {openMenu === test.id && (
                        <>
                          <div className="fixed inset-0 z-40" onClick={() => setOpenMenu(null)} />
                          <div className="absolute right-0 top-full mt-1 w-48 bg-card border rounded-lg shadow-lg z-50 py-1">
                            {test.isPublished && (
                              <>
                                <Link href={`/exam/${test.accessCode ?? test.id}`} target="_blank" onClick={() => setOpenMenu(null)}>
                                  <button className="flex items-center gap-2 px-4 py-2 text-sm w-full hover:bg-muted text-primary">
                                    <ExternalLink className="h-3.5 w-3.5" /> Take Test
                                  </button>
                                </Link>
                                <button
                                  onClick={() => {
                                    const url = `${window.location.origin}/exam/${test.accessCode ?? test.id}`;
                                    void navigator.clipboard.writeText(url);
                                    toast.success('Exam link copied!');
                                    setOpenMenu(null);
                                  }}
                                  className="flex items-center gap-2 px-4 py-2 text-sm w-full hover:bg-muted"
                                >
                                  <Copy className="h-3.5 w-3.5" /> Copy Exam Link
                                </button>
                              </>
                            )}
                            <Link href={`/dashboard/tests/${test.id}/edit`} onClick={() => setOpenMenu(null)}>
                              <button className="flex items-center gap-2 px-4 py-2 text-sm w-full hover:bg-muted">
                                <Pencil className="h-3.5 w-3.5" /> Edit
                              </button>
                            </Link>
                            <Link href={`/dashboard/tests/${test.id}/analytics`} onClick={() => setOpenMenu(null)}>
                              <button className="flex items-center gap-2 px-4 py-2 text-sm w-full hover:bg-muted text-indigo-600">
                                <BarChart2 className="h-3.5 w-3.5" /> Analytics
                              </button>
                            </Link>
                            {!test.isPublished && (
                              <button
                                onClick={() => { publishTest(test.id); setOpenMenu(null); }}
                                className="flex items-center gap-2 px-4 py-2 text-sm w-full hover:bg-muted text-green-600"
                              >
                                <Send className="h-3.5 w-3.5" /> Publish
                              </button>
                            )}
                            <button
                              onClick={() => { if (confirm('Delete this test?')) deleteTest(test.id); setOpenMenu(null); }}
                              className="flex items-center gap-2 px-4 py-2 text-sm w-full hover:bg-muted text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {(data?.totalPages ?? 1) > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <span className="text-sm">{page} / {data?.totalPages ?? 1}</span>
              <Button variant="outline" size="sm" disabled={page === (data?.totalPages ?? 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
