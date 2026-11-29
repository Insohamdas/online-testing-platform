import { IsString, IsEmail, IsOptional, IsNumber, IsObject, Allow } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterStudentDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'student@example.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: 'STU001' })
  @IsOptional()
  @IsString()
  rollNumber?: string;

  @ApiPropertyOptional({ example: '+1234567890' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Custom fields defined by the test' })
  @IsOptional()
  @IsObject()
  customFields?: Record<string, unknown>;
}

export class SaveAnswerDto {
  @ApiProperty({ example: 'question-uuid' })
  @IsString()
  questionId: string;

  @ApiProperty({ description: 'The answer value (format depends on question type)' })
  @Allow()
  answer: unknown;

  @ApiPropertyOptional({ example: 30, description: 'Time taken in seconds' })
  @IsOptional()
  @IsNumber()
  timeTaken?: number;
}

export class SubmitAttemptDto {
  @ApiPropertyOptional({ description: 'Optional final notes or comments' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class SaveEventDto {
  @ApiProperty({ example: 'tab_switch' })
  @IsString()
  type: string;

  @ApiPropertyOptional({ description: 'Additional event data' })
  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;
}
