import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProctoringService } from './proctoring.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '../generated/prisma';

@ApiTags('proctoring')
@ApiBearerAuth('access-token')
@Controller({ path: 'proctoring', version: '1' })
export class ProctoringController {
  constructor(private readonly service: ProctoringService) {}

  @Get('attempts/:id/events')
  @ApiOperation({ summary: 'List all proctoring events for an attempt' })
  getEvents(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.getEvents(id, user.orgId);
  }

  @Get('attempts/:id/risk')
  @ApiOperation({ summary: 'Get risk score for an attempt' })
  getRiskScore(@Param('id') id: string) {
    return this.service.getRiskScore(id);
  }

  @Get('flagged')
  @ApiOperation({ summary: 'List attempts with high flag count' })
  getFlagged(
    @CurrentUser() user: User,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.service.getFlaggedAttempts(user.orgId, +page, +limit);
  }
}
