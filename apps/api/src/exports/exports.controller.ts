import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import type { Response } from 'express';
import { createReadStream, existsSync } from 'fs';
import { join } from 'path';
import { ExportsService } from './exports.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { User } from '../generated/prisma';
import { ExportType } from '../generated/prisma';

@ApiTags('exports')
@ApiBearerAuth('access-token')
@Controller({ path: 'exports', version: '1' })
export class ExportsController {
  constructor(private readonly service: ExportsService) {}

  // ─────────────────────────────────────────────────────────────────────────
  // Excel Export
  // ─────────────────────────────────────────────────────────────────────────

  @Post('tests/:testId/excel')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Queue Excel results export' })
  exportExcel(@Param('testId') testId: string, @CurrentUser() user: User) {
    return this.service.exportResultsExcel(testId, user.orgId, user.id);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PDF Export
  // ─────────────────────────────────────────────────────────────────────────

  @Post('tests/:testId/pdf')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Queue PDF results export' })
  exportPdf(@Param('testId') testId: string, @CurrentUser() user: User) {
    return this.service.exportResultsPdf(testId, user.orgId, user.id);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Certificate Generation
  // ─────────────────────────────────────────────────────────────────────────

  @Post('attempts/:attemptId/certificate')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Generate certificate for a passed attempt' })
  generateCertificate(@Param('attemptId') attemptId: string, @CurrentUser() user: User) {
    return this.service.generateCertificate(attemptId, user.orgId, user.id);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Export Status & List
  // ─────────────────────────────────────────────────────────────────────────

  @Get(':exportId/status')
  @ApiOperation({ summary: 'Get export job status' })
  getStatus(@Param('exportId') exportId: string, @CurrentUser() user: User) {
    return this.service.getExportStatus(exportId, user.orgId);
  }

  @Get()
  @ApiOperation({ summary: 'List exports for organization' })
  @ApiQuery({ name: 'testId', required: false })
  @ApiQuery({ name: 'type', required: false, enum: ExportType })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  listExports(
    @CurrentUser() user: User,
    @Query('testId') testId?: string,
    @Query('type') type?: ExportType,
    @Query('limit') limit?: string,
  ) {
    return this.service.listExports(user.orgId, {
      testId,
      type,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Local File Download (fallback when S3 not configured)
  // ─────────────────────────────────────────────────────────────────────────

  @Get('download/*')
  @Public()
  @ApiOperation({ summary: 'Download locally stored export file' })
  async downloadLocalFile(@Param('0') key: string, @Res() res: Response) {
    const uploadsDir = process.env.LOCAL_UPLOADS_DIR ?? './uploads';
    const filePath = join(uploadsDir, key);

    if (!existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Determine content type
    let contentType = 'application/octet-stream';
    if (key.endsWith('.xlsx')) {
      contentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    } else if (key.endsWith('.pdf')) {
      contentType = 'application/pdf';
    }

    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${key.split('/').pop()}"`,
    });

    const stream = createReadStream(filePath);
    stream.pipe(res);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Certificate Verification (public endpoint)
// ─────────────────────────────────────────────────────────────────────────────

@ApiTags('verify')
@Controller({ path: 'verify', version: '1' })
export class VerifyController {
  constructor(private readonly exportsService: ExportsService) {}

  @Get(':attemptId')
  @Public()
  @ApiOperation({ summary: 'Verify a certificate by attempt ID' })
  async verifyCertificate(@Param('attemptId') attemptId: string) {
    const result = await this.exportsService.verifyCertificate(attemptId);

    if (!result) {
      return {
        valid: false,
        message: 'No certificate found for this attempt',
      };
    }

    return result;
  }
}
