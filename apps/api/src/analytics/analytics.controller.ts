import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '../generated/prisma';

@ApiTags('analytics')
@ApiBearerAuth('access-token')
@Controller({ path: 'analytics', version: '1' })
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get('tests/:testId')
  @ApiOperation({ summary: 'Get test-level analytics' })
  getTestAnalytics(@Param('testId') testId: string, @CurrentUser() user: User) {
    return this.service.getTestAnalytics(testId, user.orgId);
  }

  @Get('tests/:testId/detailed')
  @ApiOperation({ summary: 'Get detailed test analytics with charts data' })
  getDetailedTestAnalytics(@Param('testId') testId: string, @CurrentUser() user: User) {
    return this.service.getDetailedTestAnalytics(testId, user.orgId);
  }

  @Get('org/overview')
  @ApiOperation({ summary: 'Get org-wide analytics overview' })
  getOrgOverview(@CurrentUser() user: User) {
    return this.service.getOrgOverview(user.orgId);
  }

  @Get('students/:studentId')
  @ApiOperation({ summary: 'Get student analytics' })
  getStudentAnalytics(@Param('studentId') studentId: string, @CurrentUser() user: User) {
    return this.service.getStudentAnalytics(studentId, user.orgId);
  }
}
