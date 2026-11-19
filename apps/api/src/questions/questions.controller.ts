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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { QuestionsService } from './questions.service';
import { CreateQuestionDto, UpdateQuestionDto } from './dto/create-question.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '../generated/prisma';

@ApiTags('questions')
@ApiBearerAuth('access-token')
@Controller({ version: '1' })
export class QuestionsController {
  constructor(private readonly service: QuestionsService) {}

  @Post('sections/:sectionId/questions')
  @ApiOperation({ summary: 'Add question to a section' })
  create(
    @Param('sectionId') sectionId: string,
    @Body() dto: CreateQuestionDto,
    @CurrentUser() user: User,
  ) {
    return this.service.create(sectionId, dto, user);
  }

  @Get('sections/:sectionId/questions')
  @ApiOperation({ summary: 'List questions in a section' })
  findBySectionId(
    @Param('sectionId') sectionId: string,
    @CurrentUser() user: User,
    @Query('page') page = 1,
    @Query('limit') limit = 50,
  ) {
    return this.service.findAll(user.orgId, sectionId, undefined, +page, +limit);
  }

  @Get('questions')
  @ApiOperation({ summary: 'Search all org questions (question bank)' })
  findAll(
    @CurrentUser() user: User,
    @Query('type') type?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.service.findAll(user.orgId, undefined, type, +page, +limit);
  }

  @Get('question-bank')
  @ApiOperation({ summary: 'Search question bank with full-text' })
  searchBank(
    @CurrentUser() user: User,
    @Query('q') query = '',
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.service.searchBank(user.orgId, query, +page, +limit);
  }

  @Get('questions/:id')
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.findOne(id, user.orgId);
  }

  @Put('questions/:id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateQuestionDto,
    @CurrentUser() user: User,
  ) {
    return this.service.update(id, dto, user);
  }

  @Delete('questions/:id')
  @HttpCode(HttpStatus.OK)
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.service.remove(id, user);
  }

  @Post('questions/:id/media')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload media for a question' })
  uploadMedia(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: User,
  ) {
    // In production: upload to S3, return URL
    const mockUrl = `https://cdn.examforge.io/media/${id}/${file.originalname}`;
    return this.service.addMediaUrl(id, mockUrl, user);
  }

  @Post('sections/:sectionId/questions/import')
  @ApiOperation({ summary: 'Bulk import questions into a section' })
  importQuestions(
    @Param('sectionId') sectionId: string,
    @Body() body: { questions: CreateQuestionDto[] },
    @CurrentUser() user: User,
  ) {
    return this.service.importQuestions(sectionId, body.questions, user);
  }
}
