import { Processor, Process } from '@nestjs/bull';
import type { Job } from 'bull';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma/prisma.service';
import { StorageService } from '../common/storage/storage.service';
import { AttemptStatus, ExportStatus } from '../generated/prisma';
import * as ExcelJS from 'exceljs';
import * as puppeteer from 'puppeteer';
import * as QRCode from 'qrcode';
import * as nodemailer from 'nodemailer';

// ─────────────────────────────────────────────────────────────────────────────
// Job Interfaces
// ─────────────────────────────────────────────────────────────────────────────

export interface ExcelExportJob {
  exportId: string;
  testId: string;
  orgId: string;
  requestedBy: string;
}

export interface PdfExportJob {
  exportId: string;
  testId: string;
  orgId: string;
  requestedBy: string;
}

export interface CertificateJob {
  exportId: string;
  attemptId: string;
  orgId: string;
  requestedBy: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Processor
// ─────────────────────────────────────────────────────────────────────────────

@Processor('exports')
export class ExportsProcessor {
  private readonly logger = new Logger(ExportsProcessor.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {
    const smtpHost = config.get('SMTP_HOST');
    if (smtpHost) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: config.get<number>('SMTP_PORT') ?? 587,
        auth: {
          user: config.get<string>('SMTP_USER'),
          pass: config.get<string>('SMTP_PASS'),
        },
      });
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Excel Export
  // ───────────────────────────────────────────────────────────────────────────

  @Process('export-excel')
  async handleExcelExport(job: Job<ExcelExportJob>): Promise<void> {
    const { exportId, testId, orgId, requestedBy } = job.data;
    this.logger.log(`Processing Excel export ${exportId} for test ${testId}`);

    try {
      await this.prisma.export.update({
        where: { id: exportId },
        data: { status: ExportStatus.PROCESSING },
      });

      const test = await this.prisma.test.findFirst({
        where: { id: testId, orgId },
        include: {
          org: { select: { name: true, brandingConfig: true } },
          sections: {
            orderBy: { order: 'asc' },
            include: {
              questions: {
                orderBy: { order: 'asc' },
                select: { id: true, type: true, content: true, marks: true, order: true },
              },
            },
          },
          attempts: {
            where: { status: { in: [AttemptStatus.GRADED, AttemptStatus.SUBMITTED] } },
            include: {
              student: { select: { id: true, email: true, name: true } },
              answers: { include: { question: { select: { id: true, order: true, content: true } } } },
            },
            orderBy: { submittedAt: 'desc' },
          },
        },
      });

      if (!test) {
        throw new Error('Test not found');
      }

      const workbook = await this.generateExcelWorkbook(test);
      const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;

      const fileName = `${test.title.replace(/[^a-zA-Z0-9]/g, '_')}_results_${Date.now()}.xlsx`;
      const key = `exports/${orgId}/${testId}/${fileName}`;

      const result = await this.storage.upload(
        buffer,
        key,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );

      await this.prisma.export.update({
        where: { id: exportId },
        data: {
          status: ExportStatus.COMPLETED,
          fileName,
          fileUrl: result.url,
          fileSize: result.size,
          completedAt: new Date(),
        },
      });

      // Email download link
      const user = await this.prisma.user.findUnique({ where: { id: requestedBy } });
      if (user) {
        await this.sendExportEmail(
          user.email,
          'Excel Export Ready',
          test.title,
          result.url,
          'xlsx',
        );
      }

      this.logger.log(`Excel export ${exportId} completed`);
    } catch (error) {
      this.logger.error(`Excel export ${exportId} failed`, error);
      await this.prisma.export.update({
        where: { id: exportId },
        data: {
          status: ExportStatus.FAILED,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }
  }

  private async generateExcelWorkbook(test: TestWithRelations): Promise<ExcelJS.Workbook> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'ExamForge';
    workbook.created = new Date();

    // ─────────────────────────────────────────────────────────────────────────
    // Sheet 1: Summary
    // ─────────────────────────────────────────────────────────────────────────
    const summarySheet = workbook.addWorksheet('Summary');
    
    // Test info header
    summarySheet.mergeCells('A1:G1');
    summarySheet.getCell('A1').value = test.title;
    summarySheet.getCell('A1').font = { bold: true, size: 16 };
    summarySheet.getCell('A1').alignment = { horizontal: 'center' };

    summarySheet.mergeCells('A2:G2');
    summarySheet.getCell('A2').value = `Organization: ${test.org.name}`;
    summarySheet.getCell('A2').font = { italic: true };
    summarySheet.getCell('A2').alignment = { horizontal: 'center' };

    // Summary stats
    const gradedAttempts = test.attempts.filter((a) => a.status === 'GRADED');
    const totalCandidates = test.attempts.length;
    const passedCount = gradedAttempts.filter((a) => a.passed === true).length;
    const avgScore = gradedAttempts.length > 0
      ? gradedAttempts.reduce((s, a) => s + (a.percentage ?? 0), 0) / gradedAttempts.length
      : 0;

    summarySheet.addRow([]);
    summarySheet.addRow(['Total Candidates', totalCandidates]);
    summarySheet.addRow(['Graded', gradedAttempts.length]);
    summarySheet.addRow(['Passed', passedCount]);
    summarySheet.addRow(['Failed', gradedAttempts.length - passedCount]);
    summarySheet.addRow(['Pass Rate', `${gradedAttempts.length > 0 ? ((passedCount / gradedAttempts.length) * 100).toFixed(1) : 0}%`]);
    summarySheet.addRow(['Average Score', `${avgScore.toFixed(1)}%`]);
    summarySheet.addRow(['Time Limit', test.timeLimitMinutes ? `${test.timeLimitMinutes} minutes` : 'No limit']);
    summarySheet.addRow(['Passing Score', test.passingScore ? `${test.passingScore}%` : 'Not set']);

    // Candidate results table
    summarySheet.addRow([]);
    summarySheet.addRow([]);

    const headerRow = summarySheet.addRow([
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
    headerRow.font = { bold: true };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6366F1' } };
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });

    for (const attempt of test.attempts) {
      const name = attempt.student.name || attempt.student.email.split('@')[0];
      const duration = attempt.submittedAt
        ? Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 60000)
        : null;

      summarySheet.addRow([
        name,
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

    // Auto-fit columns
    summarySheet.columns.forEach((col) => {
      col.width = 18;
    });

    // ─────────────────────────────────────────────────────────────────────────
    // Sheet 2: Per-candidate answers
    // ─────────────────────────────────────────────────────────────────────────
    const allQuestions = test.sections.flatMap((s) => s.questions);

    const answersSheet = workbook.addWorksheet('Detailed Answers');

    // Header
    const answerHeaders = ['Candidate', 'Email', 'Total Score', '%'];
    for (const q of allQuestions) {
      answerHeaders.push(`Q${q.order} (${q.marks}pts)`);
    }
    const answerHeaderRow = answersSheet.addRow(answerHeaders);
    answerHeaderRow.font = { bold: true };
    answerHeaderRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6366F1' } };
    answerHeaderRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });

    for (const attempt of test.attempts) {
      const name = attempt.student.name || attempt.student.email.split('@')[0] || 'Unknown';

      const rowData: (string | number)[] = [
        name,
        attempt.student.email,
        attempt.totalScore ?? 0,
        attempt.percentage != null ? `${attempt.percentage.toFixed(1)}%` : '0%',
      ];

      for (const q of allQuestions) {
        const answer = attempt.answers.find((a) => a.questionId === q.id);
        if (answer) {
          const marks = answer.marksAwarded ?? 0;
          const correct = answer.isCorrect;
          rowData.push(correct === true ? `✓ ${marks}` : correct === false ? `✗ ${marks}` : `${marks}`);
        } else {
          rowData.push('—');
        }
      }

      answersSheet.addRow(rowData);
    }

    answersSheet.columns.forEach((col, idx) => {
      col.width = idx < 4 ? 20 : 12;
    });

    // ─────────────────────────────────────────────────────────────────────────
    // Sheet 3: Questions Analysis
    // ─────────────────────────────────────────────────────────────────────────
    const questionsSheet = workbook.addWorksheet('Question Analysis');

    const qHeaderRow = questionsSheet.addRow([
      'Q#',
      'Section',
      'Type',
      'Max Marks',
      'Correct %',
      'Avg Marks Awarded',
      'Difficulty',
    ]);
    qHeaderRow.font = { bold: true };
    qHeaderRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6366F1' } };
    qHeaderRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    });

    for (const section of test.sections) {
      for (const q of section.questions) {
        const answers = test.attempts.flatMap((a) => a.answers.filter((ans) => ans.questionId === q.id));
        const totalAnswers = answers.length;
        const correctCount = answers.filter((a) => a.isCorrect === true).length;
        const avgMarks = totalAnswers > 0
          ? answers.reduce((s, a) => s + (a.marksAwarded ?? 0), 0) / totalAnswers
          : 0;
        const correctPct = totalAnswers > 0 ? (correctCount / totalAnswers) * 100 : 0;

        let difficulty = 'Medium';
        if (correctPct >= 70) difficulty = 'Easy';
        else if (correctPct < 40) difficulty = 'Hard';

        questionsSheet.addRow([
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

    questionsSheet.columns.forEach((col) => {
      col.width = 16;
    });

    return workbook;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // PDF Export
  // ───────────────────────────────────────────────────────────────────────────

  @Process('export-pdf')
  async handlePdfExport(job: Job<PdfExportJob>): Promise<void> {
    const { exportId, testId, orgId, requestedBy } = job.data;
    this.logger.log(`Processing PDF export ${exportId} for test ${testId}`);

    try {
      await this.prisma.export.update({
        where: { id: exportId },
        data: { status: ExportStatus.PROCESSING },
      });

      const test = await this.prisma.test.findFirst({
        where: { id: testId, orgId },
        include: {
          org: { select: { name: true, brandingConfig: true } },
          sections: {
            orderBy: { order: 'asc' },
            include: {
              questions: {
                orderBy: { order: 'asc' },
                select: { id: true, type: true, content: true, marks: true, order: true },
              },
            },
          },
          attempts: {
            where: { status: { in: [AttemptStatus.GRADED, AttemptStatus.SUBMITTED] } },
            include: {
              student: { select: { id: true, email: true, name: true } },
              answers: true,
            },
            orderBy: { percentage: 'desc' },
          },
        },
      });

      if (!test) throw new Error('Test not found');

      const html = this.generateResultsPdfHtml(test);
      const pdfBuffer = await this.renderHtmlToPdf(html);

      const fileName = `${test.title.replace(/[^a-zA-Z0-9]/g, '_')}_results_${Date.now()}.pdf`;
      const key = `exports/${orgId}/${testId}/${fileName}`;

      const result = await this.storage.upload(pdfBuffer, key, 'application/pdf');

      await this.prisma.export.update({
        where: { id: exportId },
        data: {
          status: ExportStatus.COMPLETED,
          fileName,
          fileUrl: result.url,
          fileSize: result.size,
          completedAt: new Date(),
        },
      });

      const user = await this.prisma.user.findUnique({ where: { id: requestedBy } });
      if (user) {
        await this.sendExportEmail(user.email, 'PDF Export Ready', test.title, result.url, 'pdf');
      }

      this.logger.log(`PDF export ${exportId} completed`);
    } catch (error) {
      this.logger.error(`PDF export ${exportId} failed`, error);
      await this.prisma.export.update({
        where: { id: exportId },
        data: {
          status: ExportStatus.FAILED,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }
  }

  private generateResultsPdfHtml(test: TestWithRelations): string {
    const branding = test.org.brandingConfig as { primaryColor?: string; logoUrl?: string } | null;
    const primaryColor = branding?.primaryColor ?? '#6366f1';
    const logoUrl = branding?.logoUrl ?? '';

    const gradedAttempts = test.attempts.filter((a) => a.status === 'GRADED');
    const passedCount = gradedAttempts.filter((a) => a.passed === true).length;
    const avgScore = gradedAttempts.length > 0
      ? gradedAttempts.reduce((s, a) => s + (a.percentage ?? 0), 0) / gradedAttempts.length
      : 0;

    const candidateRows = test.attempts
      .map((a) => {
        const name = a.student.name || a.student.email;
        return `
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${name}</td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${a.student.email}</td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${a.percentage?.toFixed(1) ?? 'N/A'}%</td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">
              <span style="padding: 4px 12px; border-radius: 12px; font-size: 12px; background: ${a.passed ? '#dcfce7' : '#fee2e2'}; color: ${a.passed ? '#166534' : '#991b1b'}">
                ${a.passed ? 'PASSED' : 'FAILED'}
              </span>
            </td>
          </tr>
        `;
      })
      .join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1f2937; line-height: 1.5; }
          .header { background: ${primaryColor}; color: white; padding: 40px; text-align: center; }
          .header img { max-height: 60px; margin-bottom: 16px; }
          .header h1 { font-size: 28px; margin-bottom: 8px; }
          .header p { opacity: 0.9; }
          .container { max-width: 900px; margin: 0 auto; padding: 40px 20px; }
          .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 40px; }
          .stat-card { background: #f9fafb; border-radius: 12px; padding: 20px; text-align: center; }
          .stat-value { font-size: 32px; font-weight: bold; color: ${primaryColor}; }
          .stat-label { color: #6b7280; font-size: 14px; margin-top: 4px; }
          h2 { margin-bottom: 20px; color: #1f2937; }
          table { width: 100%; border-collapse: collapse; }
          th { background: #f3f4f6; padding: 14px 12px; text-align: left; font-weight: 600; }
          .footer { margin-top: 60px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #9ca3af; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="header">
          ${logoUrl ? `<img src="${logoUrl}" alt="${test.org.name}">` : ''}
          <h1>${test.title}</h1>
          <p>${test.org.name} • Generated on ${new Date().toLocaleDateString()}</p>
        </div>
        <div class="container">
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-value">${test.attempts.length}</div>
              <div class="stat-label">Total Candidates</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">${passedCount}</div>
              <div class="stat-label">Passed</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">${gradedAttempts.length > 0 ? ((passedCount / gradedAttempts.length) * 100).toFixed(0) : 0}%</div>
              <div class="stat-label">Pass Rate</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">${avgScore.toFixed(1)}%</div>
              <div class="stat-label">Avg Score</div>
            </div>
          </div>
          <h2>Candidate Results</h2>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th style="text-align: center;">Score</th>
                <th style="text-align: center;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${candidateRows}
            </tbody>
          </table>
          <div class="footer">
            Powered by ExamForge • Confidential Report
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Certificate Generation
  // ───────────────────────────────────────────────────────────────────────────

  @Process('generate-certificate')
  async handleCertificateGeneration(job: Job<CertificateJob>): Promise<void> {
    const { exportId, attemptId, orgId, requestedBy } = job.data;
    this.logger.log(`Generating certificate for attempt ${attemptId}`);

    try {
      await this.prisma.export.update({
        where: { id: exportId },
        data: { status: ExportStatus.PROCESSING },
      });

      const attempt = await this.prisma.attempt.findFirst({
        where: { id: attemptId, test: { orgId } },
        include: {
          student: { select: { id: true, email: true, name: true } },
          test: {
            select: {
              id: true,
              title: true,
              org: { select: { name: true, brandingConfig: true } },
            },
          },
        },
      });

      if (!attempt) throw new Error('Attempt not found');
      if (!attempt.passed) throw new Error('Cannot generate certificate for failed attempt');

      const frontendUrl = this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';

      // Generate unique certificate number
      const certNo = `CERT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      // Create certificate record first
      const certificate = await this.prisma.certificate.create({
        data: {
          attemptId,
          certificateNo: certNo,
          verificationUrl: `${frontendUrl}/verify/${attemptId}`,
        },
      });

      // Generate QR code
      const qrCodeDataUrl = await QRCode.toDataURL(certificate.verificationUrl!, {
        width: 150,
        margin: 1,
        color: { dark: '#1f2937', light: '#ffffff' },
      });

      // Generate certificate HTML and PDF
      const html = this.generateCertificateHtml(attempt, certificate, qrCodeDataUrl);
      const pdfBuffer = await this.renderHtmlToPdf(html, { landscape: true });

      const fileName = `certificate_${certNo}.pdf`;
      const key = `certificates/${orgId}/${fileName}`;

      const result = await this.storage.upload(pdfBuffer, key, 'application/pdf');

      // Update certificate with PDF URL
      await this.prisma.certificate.update({
        where: { id: certificate.id },
        data: { pdfUrl: result.url },
      });

      await this.prisma.export.update({
        where: { id: exportId },
        data: {
          status: ExportStatus.COMPLETED,
          fileName,
          fileUrl: result.url,
          fileSize: result.size,
          completedAt: new Date(),
          metadata: { certificateId: certificate.id, certificateNo: certNo },
        },
      });

      // Email certificate
      await this.sendCertificateEmail(
        attempt.student.email,
        attempt.test.title,
        result.url,
        certNo,
      );

      this.logger.log(`Certificate ${certNo} generated for attempt ${attemptId}`);
    } catch (error) {
      this.logger.error(`Certificate generation failed for ${attemptId}`, error);
      await this.prisma.export.update({
        where: { id: exportId },
        data: {
          status: ExportStatus.FAILED,
          errorMessage: error instanceof Error ? error.message : 'Unknown error',
        },
      });
    }
  }

  private generateCertificateHtml(
    attempt: AttemptWithRelations,
    certificate: { certificateNo: string; verificationUrl: string | null },
    qrCodeDataUrl: string,
  ): string {
    const branding = attempt.test.org.brandingConfig as { primaryColor?: string; logoUrl?: string } | null;
    const primaryColor = branding?.primaryColor ?? '#6366f1';
    const logoUrl = branding?.logoUrl ?? '';

    const candidateName = attempt.student.name || attempt.student.email.split('@')[0];

    const completionDate = attempt.submittedAt ?? attempt.startedAt;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400;500;600&display=swap');
          
          * { box-sizing: border-box; margin: 0; padding: 0; }
          
          body {
            font-family: 'Inter', sans-serif;
            background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          
          .certificate {
            width: 1100px;
            height: 780px;
            background: white;
            position: relative;
            padding: 50px;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
          }
          
          .border-outer {
            position: absolute;
            inset: 20px;
            border: 3px solid ${primaryColor};
            pointer-events: none;
          }
          
          .border-inner {
            position: absolute;
            inset: 30px;
            border: 1px solid ${primaryColor}40;
            pointer-events: none;
          }
          
          .corner {
            position: absolute;
            width: 60px;
            height: 60px;
            border-color: ${primaryColor};
            border-style: solid;
          }
          
          .corner-tl { top: 40px; left: 40px; border-width: 4px 0 0 4px; }
          .corner-tr { top: 40px; right: 40px; border-width: 4px 4px 0 0; }
          .corner-bl { bottom: 40px; left: 40px; border-width: 0 0 4px 4px; }
          .corner-br { bottom: 40px; right: 40px; border-width: 0 4px 4px 0; }
          
          .content {
            position: relative;
            z-index: 1;
            height: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
          }
          
          .org-logo { max-height: 50px; margin-bottom: 20px; }
          
          .org-name {
            color: ${primaryColor};
            font-size: 14px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 4px;
            margin-bottom: 30px;
          }
          
          .title {
            font-family: 'Playfair Display', serif;
            font-size: 48px;
            color: #1f2937;
            margin-bottom: 10px;
          }
          
          .subtitle {
            font-size: 18px;
            color: #6b7280;
            margin-bottom: 40px;
          }
          
          .awarded-to {
            font-size: 14px;
            color: #9ca3af;
            text-transform: uppercase;
            letter-spacing: 3px;
            margin-bottom: 10px;
          }
          
          .recipient-name {
            font-family: 'Playfair Display', serif;
            font-size: 42px;
            color: ${primaryColor};
            margin-bottom: 30px;
            border-bottom: 2px solid ${primaryColor}40;
            padding-bottom: 10px;
            padding-left: 40px;
            padding-right: 40px;
          }
          
          .course-info {
            font-size: 16px;
            color: #4b5563;
            max-width: 600px;
            line-height: 1.6;
            margin-bottom: 30px;
          }
          
          .score-badge {
            background: ${primaryColor}15;
            color: ${primaryColor};
            padding: 8px 24px;
            border-radius: 20px;
            font-weight: 600;
            font-size: 18px;
            margin-bottom: 40px;
          }
          
          .footer {
            position: absolute;
            bottom: 60px;
            left: 70px;
            right: 70px;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
          }
          
          .footer-item { text-align: center; }
          .footer-item .label { font-size: 11px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; margin-top: 8px; }
          .footer-item .value { font-size: 14px; color: #374151; font-weight: 500; }
          .qr-code { width: 100px; height: 100px; }
          .cert-number { font-size: 10px; color: #9ca3af; position: absolute; bottom: 35px; right: 70px; }
        </style>
      </head>
      <body>
        <div class="certificate">
          <div class="border-outer"></div>
          <div class="border-inner"></div>
          <div class="corner corner-tl"></div>
          <div class="corner corner-tr"></div>
          <div class="corner corner-bl"></div>
          <div class="corner corner-br"></div>
          
          <div class="content">
            ${logoUrl ? `<img src="${logoUrl}" alt="" class="org-logo">` : ''}
            <div class="org-name">${attempt.test.org.name}</div>
            <div class="title">Certificate of Completion</div>
            <div class="subtitle">This certificate is awarded to</div>
            <div class="awarded-to">Recipient</div>
            <div class="recipient-name">${candidateName}</div>
            <div class="course-info">
              For successfully completing the assessment<br>
              <strong>"${attempt.test.title}"</strong>
            </div>
            <div class="score-badge">Score: ${attempt.percentage?.toFixed(1) ?? 0}%</div>
          </div>
          
          <div class="footer">
            <div class="footer-item">
              <div class="value">${completionDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
              <div class="label">Date of Completion</div>
            </div>
            <div class="footer-item">
              <img src="${qrCodeDataUrl}" alt="QR Code" class="qr-code">
              <div class="label">Scan to Verify</div>
            </div>
          </div>
          
          <div class="cert-number">Certificate No: ${certificate.certificateNo}</div>
        </div>
      </body>
      </html>
    `;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Helpers
  // ───────────────────────────────────────────────────────────────────────────

  private async renderHtmlToPdf(
    html: string,
    options: { landscape?: boolean } = {},
  ): Promise<Buffer> {
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });
      const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape: options.landscape ?? false,
        printBackground: true,
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
      });
      return Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  }

  private async sendExportEmail(
    to: string,
    subject: string,
    testTitle: string,
    downloadUrl: string,
    format: 'xlsx' | 'pdf',
  ): Promise<void> {
    if (!this.transporter) {
      this.logger.warn(`No SMTP configured — export email to ${to} not sent`);
      return;
    }

    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px;">
        <h1 style="color: #6366f1;">ExamForge</h1>
        <h2>Your Export is Ready</h2>
        <p>Your ${format.toUpperCase()} export for <strong>"${testTitle}"</strong> is ready for download.</p>
        <a href="${downloadUrl}" style="display: inline-block; background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; margin-top: 20px; font-weight: 600;">
          Download ${format.toUpperCase()}
        </a>
        <p style="color: #6b7280; font-size: 13px; margin-top: 24px;">
          This download link will expire in 7 days.
        </p>
      </div>
    `;

    await this.transporter.sendMail({
      from: this.config.get<string>('EMAIL_FROM') ?? 'ExamForge <noreply@examforge.io>',
      to,
      subject,
      html,
    });

    this.logger.log(`Export email sent to ${to}`);
  }

  private async sendCertificateEmail(
    to: string,
    testTitle: string,
    pdfUrl: string,
    certNo: string,
  ): Promise<void> {
    if (!this.transporter) {
      this.logger.warn(`No SMTP configured — certificate email to ${to} not sent`);
      return;
    }

    const html = `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px;">
        <h1 style="color: #6366f1;">🎉 Congratulations!</h1>
        <h2>Your Certificate is Ready</h2>
        <p>You have successfully completed <strong>"${testTitle}"</strong>!</p>
        <p>Your certificate number is: <strong>${certNo}</strong></p>
        <a href="${pdfUrl}" style="display: inline-block; background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px; text-decoration: none; margin-top: 20px; font-weight: 600;">
          Download Certificate
        </a>
        <p style="color: #6b7280; font-size: 13px; margin-top: 24px;">
          Your certificate includes a QR code that can be scanned to verify its authenticity.
        </p>
      </div>
    `;

    await this.transporter.sendMail({
      from: this.config.get<string>('EMAIL_FROM') ?? 'ExamForge <noreply@examforge.io>',
      to,
      subject: `Your Certificate for "${testTitle}"`,
      html,
    });

    this.logger.log(`Certificate email sent to ${to}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Type Helpers
// ─────────────────────────────────────────────────────────────────────────────

type TestWithRelations = {
  id: string;
  title: string;
  timeLimitMinutes: number | null;
  passingScore: number | null;
  org: { name: string; brandingConfig: unknown };
  sections: Array<{
    title: string;
    questions: Array<{
      id: string;
      type: string;
      content: unknown;
      marks: number;
      order: number;
    }>;
  }>;
  attempts: Array<{
    id: string;
    status: string;
    passed: boolean | null;
    percentage: number | null;
    totalScore: number | null;
    startedAt: Date;
    submittedAt: Date | null;
    student: { id: string; email: string; name: string };
    answers: Array<{
      questionId: string;
      isCorrect: boolean | null;
      marksAwarded: number | null;
      question?: { id: string; order: number; content: unknown };
    }>;
  }>;
};

type AttemptWithRelations = {
  id: string;
  passed: boolean | null;
  percentage: number | null;
  submittedAt: Date | null;
  startedAt: Date;
  student: { id: string; email: string; name: string };
  test: {
    id: string;
    title: string;
    org: { name: string; brandingConfig: unknown };
  };
};
