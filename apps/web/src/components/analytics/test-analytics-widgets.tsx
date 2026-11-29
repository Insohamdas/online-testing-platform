'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@examora/ui';
import { cn } from '@examora/ui';
import { ArrowUpDown, ChevronDown, ChevronUp, type LucideIcon } from 'lucide-react';

export interface CandidateRow {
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

export interface QuestionHeatmapItem {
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

export type SortKey = keyof CandidateRow;
export type SortDir = 'asc' | 'desc';

export function formatDurationSeconds(secs: number): string {
  const mins = Math.floor(secs / 60);
  const remaining = secs % 60;
  return `${mins}m ${remaining}s`;
}

export function StatCard({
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

const HEATMAP_STYLES: Record<QuestionHeatmapItem['difficulty'], { bg: string; text: string }> = {
  easy: { bg: 'bg-green-100 dark:bg-green-900/30 border-green-300', text: 'text-green-700 dark:text-green-300' },
  medium: { bg: 'bg-yellow-100 dark:bg-yellow-900/30 border-yellow-300', text: 'text-yellow-700 dark:text-yellow-300' },
  hard: { bg: 'bg-red-100 dark:bg-red-900/30 border-red-300', text: 'text-red-700 dark:text-red-300' },
};

export function QuestionHeatmapCard({ items }: { items: QuestionHeatmapItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Question Difficulty Heatmap</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">No question data</p>
        ) : (
          <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))' }}>
            {items.map((q) => {
              const style = HEATMAP_STYLES[q.difficulty];
              return (
                <div
                  key={q.questionId}
                  className={cn('p-3 rounded-lg border text-center', style.bg)}
                  title={`${q.sectionTitle} - Q${q.order}\n${q.type}\nCorrect: ${q.correctPercentage}%\nAvg Time: ${q.avgTimeTaken}s`}
                >
                  <div className="text-xs text-muted-foreground mb-1">Q{q.order}</div>
                  <div className={cn('text-lg font-bold', style.text)}>{Math.round(q.correctPercentage)}%</div>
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
  );
}

export function CandidateResultsTable({
  candidates,
  totalCount,
  sortKey,
  sortDir,
  showAll,
  onSort,
  onToggleShowAll,
}: {
  candidates: CandidateRow[];
  totalCount: number;
  sortKey: SortKey;
  sortDir: SortDir;
  showAll: boolean;
  onSort: (key: SortKey) => void;
  onToggleShowAll: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Candidate Results</CardTitle>
      </CardHeader>
      <CardContent>
        {totalCount === 0 ? (
          <p className="text-muted-foreground text-center py-8">No candidates yet</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <SortableHeader label="Name" sortKey="candidateName" currentKey={sortKey} dir={sortDir} onSort={onSort} />
                    <SortableHeader label="Email" sortKey="candidateEmail" currentKey={sortKey} dir={sortDir} onSort={onSort} />
                    <SortableHeader label="Score" sortKey="percentage" currentKey={sortKey} dir={sortDir} onSort={onSort} />
                    <SortableHeader label="Status" sortKey="passed" currentKey={sortKey} dir={sortDir} onSort={onSort} />
                    <SortableHeader label="Duration" sortKey="duration" currentKey={sortKey} dir={sortDir} onSort={onSort} />
                    <SortableHeader label="Correct" sortKey="correctAnswers" currentKey={sortKey} dir={sortDir} onSort={onSort} />
                    <SortableHeader label="Submitted" sortKey="submittedAt" currentKey={sortKey} dir={sortDir} onSort={onSort} />
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((c) => (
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
                      <td className="py-3 px-2">{formatDurationSeconds(c.duration)}</td>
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
            {totalCount > 10 && (
              <button
                type="button"
                onClick={onToggleShowAll}
                className="mt-4 text-sm text-primary hover:underline flex items-center gap-1 mx-auto"
              >
                {showAll ? (
                  <>
                    Show Less <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Show All ({totalCount}) <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

