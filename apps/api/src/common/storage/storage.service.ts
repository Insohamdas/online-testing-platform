import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface UploadResult {
  url: string;
  key: string;
  size: number;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client | null = null;
  private readonly bucket: string;
  private readonly localExportsDir: string;
  private readonly useS3: boolean;
  private readonly backendUrl: string;

  constructor(private readonly config: ConfigService) {
    this.bucket = config.get<string>('S3_BUCKET') ?? 'examforge-exports';
    this.localExportsDir = path.join(process.cwd(), 'exports');
    this.backendUrl = config.get<string>('BACKEND_URL') ?? 'http://localhost:4000';

    const accessKeyId = config.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('AWS_SECRET_ACCESS_KEY');
    const region = config.get<string>('AWS_REGION') ?? 'us-east-1';

    if (accessKeyId && secretAccessKey) {
      this.s3Client = new S3Client({
        region,
        credentials: { accessKeyId, secretAccessKey },
      });
      this.useS3 = true;
      this.logger.log('S3 storage configured');
    } else {
      this.useS3 = false;
      this.logger.warn('S3 not configured — using local file storage');
    }
  }

  async upload(
    buffer: Buffer,
    key: string,
    contentType: string,
  ): Promise<UploadResult> {
    if (this.useS3 && this.s3Client) {
      return this.uploadToS3(buffer, key, contentType);
    }
    return this.uploadToLocal(buffer, key);
  }

  private async uploadToS3(
    buffer: Buffer,
    key: string,
    contentType: string,
  ): Promise<UploadResult> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });

    await this.s3Client!.send(command);

    // Generate presigned URL valid for 7 days
    const getCommand = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    const url = await getSignedUrl(this.s3Client!, getCommand, {
      expiresIn: 7 * 24 * 60 * 60, // 7 days
    });

    this.logger.log(`Uploaded to S3: ${key} (${buffer.length} bytes)`);

    return {
      url,
      key,
      size: buffer.length,
    };
  }

  private async uploadToLocal(buffer: Buffer, key: string): Promise<UploadResult> {
    // Create exports directory if needed
    await fs.mkdir(this.localExportsDir, { recursive: true });

    // Sanitize key for filesystem
    const sanitizedKey = key.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(this.localExportsDir, sanitizedKey);

    await fs.writeFile(filePath, buffer);

    // Return local download URL
    const url = `${this.backendUrl}/api/v1/exports/download/${sanitizedKey}`;

    this.logger.log(`Saved locally: ${filePath} (${buffer.length} bytes)`);

    return {
      url,
      key: sanitizedKey,
      size: buffer.length,
    };
  }

  async getLocalFile(key: string): Promise<Buffer | null> {
    try {
      const sanitizedKey = key.replace(/[^a-zA-Z0-9._-]/g, '_');
      const filePath = path.join(this.localExportsDir, sanitizedKey);
      return await fs.readFile(filePath);
    } catch {
      return null;
    }
  }

  getContentType(fileName: string): string {
    const ext = path.extname(fileName).toLowerCase();
    const types: Record<string, string> = {
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
    };
    return types[ext] ?? 'application/octet-stream';
  }
}
