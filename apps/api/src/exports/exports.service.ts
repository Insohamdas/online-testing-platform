import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { PrismaService } from '../common/prisma/prisma.service';
import { ExportType, ExportStatus } from '../generated/prisma';

@Injectable()
export class ExportsService {
  constructor(
    @InjectQueue('exports') private readonly exportsQueue: Queue,
    private readonly prisma: PrismaService,
  ) {}

  // ─────────────────────────────────────────────────────────────────────────
  // Excel Export
  // ─────────────────────────────────────────────────────────────────────────

  async exportResultsExcel(testId: string, orgId: string, requestedBy: string) {
    // Verify test exists
    const test = await this.prisma.test.findFirst({
      where: { id: testId, orgId },
      select: { id: true, title: true },
    });

    if (!test) {
      throw new NotFoundException('Test not found');
    }

    // Create export record
    const exportRecord = await this.prisma.export.create({
      data: {
        orgId,
        testId,
        type: ExportType.RESULTS_EXCEL,
        status: ExportStatus.PENDING,
        requestedBy,
      },
    });

    // Queue job
    await this.exportsQueue.add('export-excel', {
      exportId: exportRecord.id,
      testId,
      orgId,
      requestedBy,
    });

    return {
      exportId: exportRecord.id,
      status: 'queued',
      message: 'Excel export queued. You will receive an email when ready.',
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PDF Export
  // ─────────────────────────────────────────────────────────────────────────

  async exportResultsPdf(testId: string, orgId: string, requestedBy: string) {
    const test = await this.prisma.test.findFirst({
      where: { id: testId, orgId },
      select: { id: true, title: true },
    });

    if (!test) {
      throw new NotFoundException('Test not found');
    }

    const exportRecord = await this.prisma.export.create({
      data: {
        orgId,
        testId,
        type: ExportType.RESULTS_PDF,
        status: ExportStatus.PENDING,
        requestedBy,
      },
    });

    await this.exportsQueue.add('export-pdf', {
      exportId: exportRecord.id,
      testId,
      orgId,
      requestedBy,
    });

    return {
      exportId: exportRecord.id,
      status: 'queued',
      message: 'PDF export queued. You will receive an email when ready.',
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Certificate Generation
  // ─────────────────────────────────────────────────────────────────────────

  async generateCertificate(attemptId: string, orgId: string, requestedBy: string) {
    const attempt = await this.prisma.attempt.findFirst({
      where: {
        id: attemptId,
        test: { orgId },
      },
      include: {
        test: { select: { id: true, title: true } },
        certificate: true,
      },
    });

    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }

    if (!attempt.passed) {
      throw new BadRequestException('Cannot generate certificate for a failed attempt');
    }

    // Check if certificate already exists
    if (attempt.certificate) {
      return {
        certificateId: attempt.certificate.id,
        certificateNo: attempt.certificate.certificateNo,
        pdfUrl: attempt.certificate.pdfUrl,
        status: 'exists',
        message: 'Certificate already exists',
      };
    }

    const exportRecord = await this.prisma.export.create({
      data: {
        orgId,
        attemptId,
        type: ExportType.CERTIFICATE,
        status: ExportStatus.PENDING,
        requestedBy,
      },
    });

    await this.exportsQueue.add('generate-certificate', {
      exportId: exportRecord.id,
      attemptId,
      orgId,
      requestedBy,
    });

    return {
      exportId: exportRecord.id,
      status: 'queued',
      message: 'Certificate generation queued. You will receive an email when ready.',
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Status & List
  // ─────────────────────────────────────────────────────────────────────────

  async getExportStatus(exportId: string, orgId: string) {
    const exportRecord = await this.prisma.export.findFirst({
      where: { id: exportId, orgId },
    });

    if (!exportRecord) {
      throw new NotFoundException('Export not found');
    }

    return {
      id: exportRecord.id,
      type: exportRecord.type,
      status: exportRecord.status,
      fileName: exportRecord.fileName,
      fileUrl: exportRecord.fileUrl,
      fileSize: exportRecord.fileSize,
      errorMessage: exportRecord.errorMessage,
      createdAt: exportRecord.createdAt,
      completedAt: exportRecord.completedAt,
    };
  }

  async listExports(orgId: string, options?: { testId?: string; type?: ExportType; limit?: number }) {
    return this.prisma.export.findMany({
      where: {
        orgId,
        ...(options?.testId && { testId: options.testId }),
        ...(options?.type && { type: options.type }),
      },
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 50,
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Certificate Verification
  // ─────────────────────────────────────────────────────────────────────────

  async verifyCertificate(attemptId: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { attemptId },
      include: {
        attempt: {
          include: {
            student: { select: { email: true, name: true } },
            test: {
              select: {
                title: true,
                org: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    if (!certificate) {
      return null;
    }

    const candidateName = certificate.attempt.student.name || certificate.attempt.student.email.split('@')[0];

    return {
      valid: true,
      certificateNo: certificate.certificateNo,
      issuedAt: certificate.issuedAt,
      candidate: candidateName,
      testTitle: certificate.attempt.test.title,
      organization: certificate.attempt.test.org.name,
      score: certificate.attempt.percentage,
      completedAt: certificate.attempt.submittedAt,
    };
  }
}
