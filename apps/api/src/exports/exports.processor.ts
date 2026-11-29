import { Processor, Process } from '@nestjs/bull';
import type { Job } from 'bull';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma/prisma.service';
import { StorageService } from '../common/storage/storage.service';
import { AttemptStatus, ExportStatus } from '../generated/prisma';
import * as puppeteer from 'puppeteer';
import * as QRCode from 'qrcode';
import * as nodemailer from 'nodemailer';
import { buildResultsWorkbook } from './exports.workbook';
import {
  buildCertificateEmailHtml,
  buildCertificateHtml,
  buildExportEmailHtml,
  buildResultsPdfHtml,
} from './exports.templates';
import type {
  CertificateJob,
  ExcelExportJob,
  PdfExportJob,
  TestWithRelations,
} from './exports.types';

export type { CertificateJob, ExcelExportJob, PdfExportJob } from './exports.types';

@Processor('exports')
export class ExportsProcessor {
  private readonly logger = new Logger(ExportsProcessor.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {
    const smtpHost = config.get<string>('SMTP_HOST');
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

  @Process('export-excel')
  async handleExcelExport(job: Job<ExcelExportJob>): Promise<void> {
    const { exportId, testId, orgId, requestedBy } = job.data;
    this.logger.log(`Processing Excel export ${exportId} for test ${testId}`);

    try {
      const test = await this.loadTestForExport(exportId, testId, orgId, { answersIncludeQuestion: true });
      const workbook = buildResultsWorkbook(test);
      const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;

      const fileName = `${test.title.replace(/[^a-zA-Z0-9]/g, '_')}_results_${Date.now()}.xlsx`;
      const key = `exports/${orgId}/${testId}/${fileName}`;
      const result = await this.storage.upload(
        buffer,
        key,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );

      await this.markExportCompleted(exportId, fileName, result.url, result.size);
      await this.notifyRequester(requestedBy, 'Excel Export Ready', test.title, result.url, 'xlsx');
      this.logger.log(`Excel export ${exportId} completed`);
    } catch (error) {
      await this.markExportFailed(exportId, `Excel export ${exportId} failed`, error);
    }
  }

  @Process('export-pdf')
  async handlePdfExport(job: Job<PdfExportJob>): Promise<void> {
    const { exportId, testId, orgId, requestedBy } = job.data;
    this.logger.log(`Processing PDF export ${exportId} for test ${testId}`);

    try {
      const test = await this.loadTestForExport(exportId, testId, orgId, { orderByPercentage: true });
      const html = buildResultsPdfHtml(test);
      const pdfBuffer = await this.renderHtmlToPdf(html);

      const fileName = `${test.title.replace(/[^a-zA-Z0-9]/g, '_')}_results_${Date.now()}.pdf`;
      const key = `exports/${orgId}/${testId}/${fileName}`;
      const result = await this.storage.upload(pdfBuffer, key, 'application/pdf');

      await this.markExportCompleted(exportId, fileName, result.url, result.size);
      await this.notifyRequester(requestedBy, 'PDF Export Ready', test.title, result.url, 'pdf');
      this.logger.log(`PDF export ${exportId} completed`);
    } catch (error) {
      await this.markExportFailed(exportId, `PDF export ${exportId} failed`, error);
    }
  }

  @Process('generate-certificate')
  async handleCertificateGeneration(job: Job<CertificateJob>): Promise<void> {
    const { exportId, attemptId, orgId } = job.data;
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
      const certNo = `CERT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

      const certificate = await this.prisma.certificate.create({
        data: {
          attemptId,
          certificateNo: certNo,
          verificationUrl: `${frontendUrl}/verify/${attemptId}`,
        },
      });

      const qrCodeDataUrl = await QRCode.toDataURL(certificate.verificationUrl!, {
        width: 150,
        margin: 1,
        color: { dark: '#1f2937', light: '#ffffff' },
      });

      const html = buildCertificateHtml(attempt, certificate, qrCodeDataUrl);
      const pdfBuffer = await this.renderHtmlToPdf(html, { landscape: true });

      const fileName = `certificate_${certNo}.pdf`;
      const result = await this.storage.upload(pdfBuffer, `certificates/${orgId}/${fileName}`, 'application/pdf');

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

      await this.sendEmail(
        attempt.student.email,
        `Your Certificate for "${attempt.test.title}"`,
        buildCertificateEmailHtml(attempt.test.title, result.url, certNo),
      );

      this.logger.log(`Certificate ${certNo} generated for attempt ${attemptId}`);
    } catch (error) {
      await this.markExportFailed(exportId, `Certificate generation failed for ${attemptId}`, error);
    }
  }

  private async loadTestForExport(
    exportId: string,
    testId: string,
    orgId: string,
    options: { answersIncludeQuestion?: boolean; orderByPercentage?: boolean },
  ): Promise<TestWithRelations> {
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
            answers: options.answersIncludeQuestion
              ? { include: { question: { select: { id: true, order: true, content: true } } } }
              : true,
          },
          orderBy: options.orderByPercentage ? { percentage: 'desc' } : { submittedAt: 'desc' },
        },
      },
    });

    if (!test) throw new Error('Test not found');
    return test;
  }

  private async markExportCompleted(exportId: string, fileName: string, fileUrl: string, fileSize: number): Promise<void> {
    await this.prisma.export.update({
      where: { id: exportId },
      data: { status: ExportStatus.COMPLETED, fileName, fileUrl, fileSize, completedAt: new Date() },
    });
  }

  private async markExportFailed(exportId: string, logMessage: string, error: unknown): Promise<void> {
    this.logger.error(logMessage, error);
    await this.prisma.export.update({
      where: { id: exportId },
      data: {
        status: ExportStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      },
    });
  }

  private async notifyRequester(
    requestedBy: string,
    subject: string,
    testTitle: string,
    downloadUrl: string,
    format: 'xlsx' | 'pdf',
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: requestedBy } });
    if (!user) return;
    await this.sendEmail(user.email, subject, buildExportEmailHtml(testTitle, downloadUrl, format));
  }

  private async renderHtmlToPdf(html: string, options: { landscape?: boolean } = {}): Promise<Buffer> {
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

  private async sendEmail(to: string, subject: string, html: string): Promise<void> {
    if (!this.transporter) {
      this.logger.warn(`No SMTP configured — email to ${to} not sent`);
      return;
    }
    await this.transporter.sendMail({
      from: this.config.get<string>('EMAIL_FROM') ?? 'Examora <noreply@examora.io>',
      to,
      subject,
      html,
    });
    this.logger.log(`Email sent to ${to}`);
  }
}
