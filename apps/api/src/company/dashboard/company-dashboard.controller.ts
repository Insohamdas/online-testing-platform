import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CompanyDashboardService } from './company-dashboard.service';
import { CompanyJwtAuthGuard } from '../guards/company-jwt-auth.guard';

@ApiTags('company-dashboard')
@ApiBearerAuth('company-access-token')
@UseGuards(CompanyJwtAuthGuard)
@Controller({ path: 'company/dashboard', version: '1' })
export class CompanyDashboardController {
  constructor(private readonly dashboardService: CompanyDashboardService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get company dashboard overview' })
  getOverview() {
    return this.dashboardService.getOverview();
  }

  @Get('trends')
  @ApiOperation({ summary: 'Get activity trends' })
  getTrends(@Query('days') days?: number) {
    return this.dashboardService.getActivityTrends(days ?? 30);
  }

  @Get('expiring-institutes')
  @ApiOperation({ summary: 'Get institutes nearing expiration' })
  getExpiringInstitutes(@Query('days') days?: number) {
    return this.dashboardService.getExpiringInstitutes(days ?? 30);
  }

  @Get('top-institutes')
  @ApiOperation({ summary: 'Get top institutes by metric' })
  getTopInstitutes(
    @Query('metric') metric?: 'tests' | 'students' | 'attempts',
    @Query('limit') limit?: number,
  ) {
    return this.dashboardService.getTopInstitutes(metric ?? 'tests', limit ?? 10);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Get recent audit logs' })
  getAuditLogs(@Query('limit') limit?: number) {
    return this.dashboardService.getRecentAuditLogs(limit ?? 50);
  }
}
