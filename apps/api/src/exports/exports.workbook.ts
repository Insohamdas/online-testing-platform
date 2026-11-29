import * as ExcelJS from 'exceljs';
import type { TestWithRelations } from './exports.types';

function styleHeaderRow(row: ExcelJS.Row): void {
  row.font = { bold: true };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6366F1' } };
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  });
}

function getCandidateDisplayName(student: { name: string; email: string }): string {
  return student.name || student.email.split('@')[0] || 'Unknown';
}

export function buildResultsWorkbook(test: TestWithRelations): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Examora';
  workbook.created = new Date();

  buildSummarySheet(workbook, test);
  buildDetailedAnswersSheet(workbook, test);
  buildQuestionAnalysisSheet(workbook, test);

  return workbook;
}

function buildSummarySheet(workbook: ExcelJS.Workbook, test: TestWithRelations): void {
  const sheet = workbook.addWorksheet('Summary');

  sheet.mergeCells('A1:G1');
  sheet.getCell('A1').value = test.title;
  sheet.getCell('A1').font = { bold: true, size: 16 };
  sheet.getCell('A1').alignment = { horizontal: 'center' };

  sheet.mergeCells('A2:G2');
  sheet.getCell('A2').value = `Organization: ${test.org.name}`;
  sheet.getCell('A2').font = { italic: true };
  sheet.getCell('A2').alignment = { horizontal: 'center' };

  const gradedAttempts = test.attempts.filter((a) => a.status === 'GRADED');
  const passedCount = gradedAttempts.filter((a) => a.passed === true).length;
  const avgScore =
    gradedAttempts.length > 0
      ? gradedAttempts.reduce((sum, a) => sum + (a.percentage ?? 0), 0) / gradedAttempts.length
      : 0;
  const passRate = gradedAttempts.length > 0 ? ((passedCount / gradedAttempts.length) * 100).toFixed(1) : '0';

  sheet.addRow([]);
  sheet.addRow(['Total Candidates', test.attempts.length]);
  sheet.addRow(['Graded', gradedAttempts.length]);
  sheet.addRow(['Passed', passedCount]);
  sheet.addRow(['Failed', gradedAttempts.length - passedCount]);
  sheet.addRow(['Pass Rate', `${passRate}%`]);
  sheet.addRow(['Average Score', `${avgScore.toFixed(1)}%`]);
  sheet.addRow(['Time Limit', test.timeLimitMinutes ? `${test.timeLimitMinutes} minutes` : 'No limit']);
  sheet.addRow(['Passing Score', test.passingScore ? `${test.passingScore}%` : 'Not set']);

  sheet.addRow([]);
  sheet.addRow([]);

  const headerRow = sheet.addRow([
    'Candidate Name',
    'Email',
    'Score',
    'Percentage',
    'Status',
    'Passed',
    'Started',
    'Submitted',
    'Duration (min)',
  ]);
  styleHeaderRow(headerRow);

  for (const attempt of test.attempts) {
    const duration = attempt.submittedAt
      ? Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 60000)
      : null;

    sheet.addRow([
      getCandidateDisplayName(attempt.student),
      attempt.student.email,
      attempt.totalScore ?? 'N/A',
      attempt.percentage != null ? `${attempt.percentage.toFixed(1)}%` : 'N/A',
      attempt.status,
      attempt.passed != null ? (attempt.passed ? 'Yes' : 'No') : 'N/A',
      attempt.startedAt.toLocaleString(),
      attempt.submittedAt?.toLocaleString() ?? 'In progress',
      duration ?? 'N/A',
    ]);
  }

  sheet.columns.forEach((col) => {
    col.width = 18;
  });
}

function buildDetailedAnswersSheet(workbook: ExcelJS.Workbook, test: TestWithRelations): void {
  const sheet = workbook.addWorksheet('Detailed Answers');
  const allQuestions = test.sections.flatMap((s) => s.questions);

  const headers = ['Candidate', 'Email', 'Total Score', '%', ...allQuestions.map((q) => `Q${q.order} (${q.marks}pts)`)];
  styleHeaderRow(sheet.addRow(headers));

  for (const attempt of test.attempts) {
    const rowData: (string | number)[] = [
      getCandidateDisplayName(attempt.student),
      attempt.student.email,
      attempt.totalScore ?? 0,
      attempt.percentage != null ? `${attempt.percentage.toFixed(1)}%` : '0%',
    ];

    for (const q of allQuestions) {
      const answer = attempt.answers.find((a) => a.questionId === q.id);
      if (!answer) {
        rowData.push('—');
        continue;
      }
      const marks = answer.marksAwarded ?? 0;
      rowData.push(answer.isCorrect === true ? `✓ ${marks}` : answer.isCorrect === false ? `✗ ${marks}` : `${marks}`);
    }

    sheet.addRow(rowData);
  }

  sheet.columns.forEach((col, idx) => {
    col.width = idx < 4 ? 20 : 12;
  });
}

function buildQuestionAnalysisSheet(workbook: ExcelJS.Workbook, test: TestWithRelations): void {
  const sheet = workbook.addWorksheet('Question Analysis');
  styleHeaderRow(
    sheet.addRow(['Q#', 'Section', 'Type', 'Max Marks', 'Correct %', 'Avg Marks Awarded', 'Difficulty']),
  );

  for (const section of test.sections) {
    for (const q of section.questions) {
      const answers = test.attempts.flatMap((a) => a.answers.filter((ans) => ans.questionId === q.id));
      const totalAnswers = answers.length;
      const correctCount = answers.filter((a) => a.isCorrect === true).length;
      const avgMarks =
        totalAnswers > 0 ? answers.reduce((sum, a) => sum + (a.marksAwarded ?? 0), 0) / totalAnswers : 0;
      const correctPct = totalAnswers > 0 ? (correctCount / totalAnswers) * 100 : 0;

      const difficulty = correctPct >= 70 ? 'Easy' : correctPct < 40 ? 'Hard' : 'Medium';

      sheet.addRow([
        q.order,
        section.title,
        q.type,
        q.marks,
        `${correctPct.toFixed(1)}%`,
        avgMarks.toFixed(2),
        difficulty,
      ]);
    }
  }

  sheet.columns.forEach((col) => {
    col.width = 16;
  });
}

