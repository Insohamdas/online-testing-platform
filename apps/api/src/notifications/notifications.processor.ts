import { Processor, Process } from '@nestjs/bull';
import type { Job } from 'bull';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { SendEmailJob } from './notifications.service';

const EMAIL_TEMPLATES: Record<string, (ctx: Record<string, unknown>) => string> = {
  'test-invitation': (ctx) => `
    <div style="font-family:sans-serif;max-width:600px;margin:auto">
      <h1 style="color:#6366f1">ExamForge</h1>
      <h2>You've been invited to take a test</h2>
      <p>You have been invited to take <strong>${String(ctx['testTitle'])}</strong> by ${String(ctx['orgName'])}.</p>
      <a href="${String(ctx['testLink'])}" style="display:inline-block;background:#6366f1;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;margin-top:16px">Take Test</a>
      ${ctx['expiresAt'] ? `<p style="color:#666;margin-top:16px">This link expires on ${new Date(ctx['expiresAt'] as string).toLocaleDateString()}</p>` : ''}
    </div>`,
  'results-ready': (ctx) => `
    <div style="font-family:sans-serif;max-width:600px;margin:auto">
      <h1 style="color:#6366f1">ExamForge</h1>
      <h2>Your Results Are Ready</h2>
      <p>You scored <strong>${String(ctx['score'])}%</strong> on <strong>${String(ctx['testTitle'])}</strong>.</p>
      <p style="font-size:18px">${ctx['passed'] ? '✅ You <strong>passed</strong>!' : '❌ You did not pass this time.'}</p>
      <a href="${String(ctx['resultsLink'])}" style="display:inline-block;background:#6366f1;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;margin-top:16px">View Results</a>
    </div>`,
  'member-invite': (ctx) => `
    <div style="font-family:sans-serif;max-width:600px;margin:auto">
      <h1 style="color:#6366f1">ExamForge</h1>
      <h2>You've been invited to join ${String(ctx['orgName'])}</h2>
      <p>You've been invited as a <strong>${String(ctx['role'])}</strong>.</p>
      <a href="${String(ctx['inviteLink'])}" style="display:inline-block;background:#6366f1;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;margin-top:16px">Accept Invite</a>
    </div>`,
  'test-reminder': (ctx) => `
    <div style="font-family:sans-serif;max-width:600px;margin:auto">
      <h1 style="color:#6366f1">ExamForge</h1>
      <h2>Reminder: Test starts in 1 hour</h2>
      <p><strong>${String(ctx['testTitle'])}</strong> is starting soon.</p>
      <a href="${String(ctx['testLink'])}" style="display:inline-block;background:#6366f1;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;margin-top:16px">Open Test</a>
    </div>`,
};

@Processor('notifications')
export class NotificationsProcessor {
  private readonly logger = new Logger(NotificationsProcessor.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ConfigService) {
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

  @Process('send-email')
  async handleSendEmail(job: Job<SendEmailJob>): Promise<void> {
    const { to, subject, template, context } = job.data;

    const htmlFn = EMAIL_TEMPLATES[template];
    const html = htmlFn ? htmlFn(context) : `<p>${subject}</p>`;

    if (!this.transporter) {
      this.logger.warn(`No SMTP configured — email to ${to} not sent (template: ${template})`);
      return;
    }

    await this.transporter.sendMail({
      from: this.config.get<string>('EMAIL_FROM') ?? 'ExamForge <noreply@examforge.io>',
      to,
      subject,
      html,
    });

    this.logger.log(`Email sent to ${to}: ${subject}`);
  }
}
