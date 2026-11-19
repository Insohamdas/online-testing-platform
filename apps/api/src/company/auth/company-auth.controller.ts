import {
  Controller,
  Post,
  Get,
  Put,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { CompanyAuthService } from './company-auth.service';
import { CompanyRegisterDto, CompanyLoginDto, UpdateCompanyProfileDto } from './dto/company-auth.dto';
import { CompanyJwtAuthGuard } from '../guards/company-jwt-auth.guard';
import { CurrentCompanyAdmin, CompanyAdmin } from '../decorators/current-company-admin.decorator';

@ApiTags('company-auth')
@Controller({ path: 'company/auth', version: '1' })
export class CompanyAuthController {
  constructor(private readonly authService: CompanyAuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new company admin' })
  register(@Body() dto: CompanyRegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Company admin login' })
  login(@Body() dto: CompanyLoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Post('refresh')
  @UseGuards(CompanyJwtAuthGuard)
  @ApiBearerAuth('company-access-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh company admin tokens' })
  refresh(@CurrentCompanyAdmin() admin: CompanyAdmin) {
    return this.authService.refreshToken(admin.id);
  }

  @Get('me')
  @UseGuards(CompanyJwtAuthGuard)
  @ApiBearerAuth('company-access-token')
  @ApiOperation({ summary: 'Get company admin profile' })
  getProfile(@CurrentCompanyAdmin() admin: CompanyAdmin) {
    return this.authService.getProfile(admin.id);
  }

  @Put('me')
  @UseGuards(CompanyJwtAuthGuard)
  @ApiBearerAuth('company-access-token')
  @ApiOperation({ summary: 'Update company admin profile' })
  updateProfile(
    @CurrentCompanyAdmin() admin: CompanyAdmin,
    @Body() dto: UpdateCompanyProfileDto,
  ) {
    return this.authService.updateProfile(admin.id, dto);
  }
}
