import {
  Controller,
  Get,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AttemptsService } from './attempts.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '../generated/prisma';

@ApiTags('attempts')
@ApiBearerAuth('access-token')
@Controller({ path: 'attempts', version: '1' })
export class AttemptsController {
  constructor(private readonly service: AttemptsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get attempt details (teacher view)' })
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.findOne(id, user.orgId);
  }

  @Get()
  @ApiOperation({ summary: 'List all attempts for a test' })
  listAttempts(
    @CurrentUser() user: User,
    @Query('testId') testId?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.service.listAttempts(user.orgId, testId, +page, +limit);
  }
}
