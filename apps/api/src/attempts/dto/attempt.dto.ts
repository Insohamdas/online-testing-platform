import { IsString, IsOptional, IsNumber, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SaveAnswerDto {
  @ApiProperty()
  @IsString()
  questionId: string;

  @ApiProperty({ description: 'Answer response (type depends on question type)' })
  response: unknown;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  timeTaken?: number;
}
