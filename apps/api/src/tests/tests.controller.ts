import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TestsService } from './tests.service';
import { CreateTestDto, UpdateTestDto } from './dto/create-test.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '../generated/prisma';

@ApiTags('tests')
@ApiBearerAuth('access-token')
@Controller({ path: 'tests', version: '1' })
export class TestsController {
  constructor(private readonly service: TestsService) {}

  @Post()
  create(@Body() dto: CreateTestDto, @CurrentUser() user: User) {
    return this.service.create(dto, user);
  }

  @Get()
  findAll(
    @CurrentUser() user: User,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
    @Query('search') search?: string,
  ) {
    return this.service.findAll(user, +page, +limit, search);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.findOne(id, user);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateTestDto, @CurrentUser() user: User) {
    return this.service.update(id, dto, user);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a test (make it live)' })
  publish(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.publish(id, user);
  }

  @Post(':id/duplicate')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Clone an entire test' })
  duplicate(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.duplicate(id, user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  softDelete(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.softDelete(id, user);
  }
}
