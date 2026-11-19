import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { GradingService } from './grading.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { User } from '../generated/prisma';

@ApiTags('grading')
@ApiBearerAuth('access-token')
@Controller({ path: 'grading', version: '1' })
export class GradingController {
  constructor(private readonly service: GradingService) {}

  @Get('results/:attemptId')
  @ApiOperation({ summary: 'Get grading result for an attempt' })
  getResult(@Param('attemptId') attemptId: string, @CurrentUser() user: User) {
    return this.service.getResult(attemptId, user.orgId);
  }

  @Post('answers/:answerId/grade')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Manually grade a short-answer or essay question' })
  manualGrade(
    @Param('answerId') answerId: string,
    @Body('isCorrect') isCorrect: boolean,
    @Body('marksAwarded') marksAwarded: number,
    @Body('feedback') feedback?: string,
  ) {
    return this.service.manualGradeAnswer(answerId, isCorrect, marksAwarded, feedback);
  }
}
