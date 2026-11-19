import { IsString, IsEmail, IsOptional, IsNumber, Min, IsDateString, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InstituteStatus } from '../../../generated/prisma';

export class CreateInstituteDto {
  @ApiProperty({ example: 'ABC Institute' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'admin@abcinstitute.com' })
  @IsEmail()
  adminEmail: string;

  @ApiProperty({ example: 'securePassword123' })
  @IsString()
  adminPassword: string;

  @ApiProperty({ example: 'John Admin' })
  @IsString()
  adminName: string;

  @ApiPropertyOptional({ example: '+1234567890' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: '123 Main St' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  maxTeachers?: number;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  maxTests?: number;

  @ApiPropertyOptional({ example: '2025-12-31T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  planExpiresAt?: string;
}

export class UpdateInstituteDto {
  @ApiPropertyOptional({ example: 'New Institute Name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: '+1234567890' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: '456 New St' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  maxTeachers?: number;

  @ApiPropertyOptional({ example: 200 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  maxTests?: number;

  @ApiPropertyOptional({ example: '2026-12-31T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  planExpiresAt?: string;

  @ApiPropertyOptional({ enum: InstituteStatus })
  @IsOptional()
  @IsEnum(InstituteStatus)
  status?: InstituteStatus;
}

export class ListInstitutesQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsNumber()
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @IsNumber()
  limit?: number;

  @ApiPropertyOptional({ enum: InstituteStatus })
  @IsOptional()
  @IsEnum(InstituteStatus)
  status?: InstituteStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;
}
