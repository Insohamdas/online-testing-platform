import {
  Controller,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { OrganizationsService } from './organizations.service';
import { UpdateOrgDto } from './dto/update-org.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '../generated/prisma';
import { UserRole } from '../generated/prisma';

@ApiTags('organizations')
@ApiBearerAuth('access-token')
@Controller({ path: 'org', version: '1' })
export class OrganizationsController {
  constructor(private readonly service: OrganizationsService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current organization' })
  getMyOrg(@CurrentUser() user: User) {
    return this.service.getMyOrg(user.orgId);
  }

  @Put('me')
  @ApiOperation({ summary: 'Update organization details' })
  updateOrg(@Body() dto: UpdateOrgDto, @CurrentUser() user: User) {
    return this.service.updateOrg(user.orgId, dto, user);
  }

  @Get('members')
  @ApiOperation({ summary: 'List organization members' })
  getMembers(
    @CurrentUser() user: User,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.service.getMembers(user.orgId, +page, +limit);
  }

  @Put('members/:id/role')
  @ApiOperation({ summary: 'Change member role' })
  changeMemberRole(
    @Param('id') memberId: string,
    @Body('role') role: UserRole,
    @CurrentUser() user: User,
  ) {
    return this.service.changeMemberRole(user.orgId, memberId, role, user);
  }

  @Delete('members/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a member from the organization' })
  removeMember(@Param('id') memberId: string, @CurrentUser() user: User) {
    return this.service.removeMember(user.orgId, memberId, user);
  }
}
