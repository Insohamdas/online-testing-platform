import { IsString, IsOptional, MaxLength, IsUrl } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateOrgDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customDomain?: string;

  @ApiPropertyOptional()
  @IsOptional()
  brandingConfig?: Record<string, unknown>;
}

export class InviteMemberDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @IsUrl()
  email?: string;

  emails?: string[];

  role?: string;
}
