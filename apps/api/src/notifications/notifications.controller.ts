import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth('access-token')
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Post('test-invitation')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Send test invitation email' })
  sendInvitation(
    @Body() body: {
      to: string;
      testTitle: string;
      testLink: string;
      orgName: string;
      expiresAt?: string;
    },
  ) {
    return this.service.sendTestInvitation({
      ...body,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
    });
  }
}
