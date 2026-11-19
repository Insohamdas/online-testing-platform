import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Headers,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { ExamService } from './exam.service';
import { RegisterStudentDto, SaveAnswerDto, SubmitAttemptDto, SaveEventDto } from './dto/exam.dto';

@ApiTags('exam')
@Controller({ path: 'exam', version: '1' })
export class ExamController {
  constructor(private readonly examService: ExamService) {}

  /**
   * Get test info by access code (public)
   */
  @Public()
  @Get(':accessCode')
  @ApiOperation({ summary: 'Get test information by access code' })
  getTestInfo(@Param('accessCode') accessCode: string) {
    return this.examService.getTestByAccessCode(accessCode);
  }

  /**
   * Register student and start exam (public)
   */
  @Public()
  @Post(':accessCode/start')
  @ApiOperation({ summary: 'Register student and start exam attempt' })
  startExam(
    @Param('accessCode') accessCode: string,
    @Body() dto: RegisterStudentDto,
  ) {
    return this.examService.registerAndStart(accessCode, dto);
  }

  /**
   * Save an answer (requires session token)
   */
  @Public()
  @Post('answer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save answer for a question' })
  @ApiHeader({ name: 'x-exam-session', description: 'Student session token' })
  saveAnswer(
    @Headers('x-exam-session') sessionToken: string,
    @Body() dto: SaveAnswerDto,
  ) {
    if (!sessionToken) {
      throw new UnauthorizedException('Session token required');
    }
    const session = this.examService.validateSession(sessionToken);
    return this.examService.saveAnswer(session, dto);
  }

  /**
   * Submit the exam (requires session token)
   */
  @Public()
  @Post('submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit the exam' })
  @ApiHeader({ name: 'x-exam-session', description: 'Student session token' })
  submitExam(
    @Headers('x-exam-session') sessionToken: string,
    @Body() dto: SubmitAttemptDto,
  ) {
    if (!sessionToken) {
      throw new UnauthorizedException('Session token required');
    }
    const session = this.examService.validateSession(sessionToken);
    return this.examService.submitAttempt(session, dto);
  }

  /**
   * Save proctoring event (requires session token)
   */
  @Public()
  @Post('event')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Save a proctoring event' })
  @ApiHeader({ name: 'x-exam-session', description: 'Student session token' })
  saveEvent(
    @Headers('x-exam-session') sessionToken: string,
    @Body() dto: SaveEventDto,
  ) {
    if (!sessionToken) {
      throw new UnauthorizedException('Session token required');
    }
    const session = this.examService.validateSession(sessionToken);
    return this.examService.saveEvent(session, dto);
  }

  /**
   * Get attempt status (requires session token)
   */
  @Public()
  @Get('status')
  @ApiOperation({ summary: 'Get current attempt status and results' })
  @ApiHeader({ name: 'x-exam-session', description: 'Student session token' })
  getStatus(@Headers('x-exam-session') sessionToken: string) {
    if (!sessionToken) {
      throw new UnauthorizedException('Session token required');
    }
    const session = this.examService.validateSession(sessionToken);
    return this.examService.getAttemptStatus(session);
  }
}
