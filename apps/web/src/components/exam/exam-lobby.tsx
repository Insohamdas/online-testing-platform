'use client';

import type { FormEvent } from 'react';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from '@examora/ui';
import { BookOpen, Clock, Play } from 'lucide-react';
import type { PublicTestInfo } from './types';

interface ExamLobbyProps {
  testInfo: PublicTestInfo;
  accessCode: string;
  studentName: string;
  studentEmail: string;
  rollNumber: string;
  starting: boolean;
  onNameChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onRollNumberChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
}

export function ExamLobby({
  testInfo,
  accessCode,
  studentName,
  studentEmail,
  rollNumber,
  starting,
  onNameChange,
  onEmailChange,
  onRollNumberChange,
  onSubmit,
}: ExamLobbyProps) {
  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="max-w-lg w-full">
        <CardHeader>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-primary">Examora</span>
            <Badge variant="secondary">{testInfo.organization.name}</Badge>
          </div>
          <CardTitle className="text-2xl pt-2">{testInfo.title}</CardTitle>
          {testInfo.description && <CardDescription>{testInfo.description}</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center gap-4 text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-primary" />
              {testInfo.timeLimitMinutes ? `${testInfo.timeLimitMinutes} minutes` : 'Untimed'}
            </span>
            <span className="flex items-center gap-1.5">
              <BookOpen className="h-4 w-4 text-primary" />
              Access Code: <code className="font-mono font-semibold text-foreground">{accessCode}</code>
            </span>
          </div>

          {testInfo.instructions && (
            <div className="text-sm bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg p-3 space-y-1">
              <p className="font-medium text-blue-900 dark:text-blue-200">Instructions</p>
              <p className="text-blue-800 dark:text-blue-300 whitespace-pre-wrap">{testInfo.instructions}</p>
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Full Name *</label>
              <Input
                required
                placeholder="Enter your name"
                value={studentName}
                onChange={(e) => onNameChange(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Email Address *</label>
              <Input
                required
                type="email"
                placeholder="you@example.com"
                value={studentEmail}
                onChange={(e) => onEmailChange(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Roll Number / ID (optional)</label>
              <Input
                placeholder="e.g. STU001"
                value={rollNumber}
                onChange={(e) => onRollNumberChange(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" isLoading={starting}>
              <Play className="h-4 w-4 mr-2" /> Start Exam
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

