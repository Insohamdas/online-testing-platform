import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import type { Queue } from 'bull';
import { PrismaService } from '../common/prisma/prisma.service';

export interface SendEmailJob {
  to: string;
  subject: string;
  template: string;
  context: Record<string, unknown>;
}

export enum EmailTemplate {
  TEST_INVITATION = 'test-invitation',
  TEST_REMINDER = 'test-reminder',
  RESULTS_READY = 'results-ready',
  CERTIFICATE_ISSUED = 'certificate-issued',
  MEMBER_INVITE = 'member-invite',
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('notifications') private readonly notificationsQueue: Queue,
  ) {}

  async sendTestInvitation(params: {
    to: string;
    testTitle: string;
    testLink: string;
    orgName: string;
    expiresAt?: Date;
  }) {
    await this.notificationsQueue.add(
      'send-email',
      {
        to: params.to,
        subject: `You've been invited to take: ${params.testTitle}`,
        template: EmailTemplate.TEST_INVITATION,
        context: params,
      } as SendEmailJob,
      { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
    );
    return { queued: true };
  }

  async sendResultsReady(params: {
    to: string;
    testTitle: string;
    score: number;
    passed: boolean;
    resultsLink: string;
  }) {
    await this.notificationsQueue.add('send-email', {
      to: params.to,
      subject: `Your results for "${params.testTitle}" are ready`,
      template: EmailTemplate.RESULTS_READY,
      context: params,
    } as SendEmailJob);
    return { queued: true };
  }

  async sendMemberInvite(params: {
    to: string;
    orgName: string;
    inviteLink: string;
    role: string;
  }) {
    await this.notificationsQueue.add('send-email', {
      to: params.to,
      subject: `You've been invited to join ${params.orgName} on ExamForge`,
      template: EmailTemplate.MEMBER_INVITE,
      context: params,
    } as SendEmailJob);
    return { queued: true };
  }
}
