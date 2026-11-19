import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SectionsService } from './sections.service';
import { CreateSectionDto, UpdateSectionDto } from './dto/section.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '../generated/prisma';

@ApiTags('sections')
@ApiBearerAuth('access-token')
@Controller({ path: 'tests/:testId/sections', version: '1' })
export class SectionsController {
  constructor(private readonly service: SectionsService) {}

  @Post()
  create(
    @Param('testId') testId: string,
    @Body() dto: CreateSectionDto,
    @CurrentUser() user: User,
  ) {
    return this.service.create(testId, dto, user);
  }

  @Put(':sectionId')
  update(
    @Param('testId') testId: string,
    @Param('sectionId') sectionId: string,
    @Body() dto: UpdateSectionDto,
    @CurrentUser() user: User,
  ) {
    return this.service.update(testId, sectionId, dto, user);
  }

  @Delete(':sectionId')
  @HttpCode(HttpStatus.OK)
  remove(
    @Param('testId') testId: string,
    @Param('sectionId') sectionId: string,
    @CurrentUser() user: User,
  ) {
    return this.service.remove(testId, sectionId, user);
  }
}
