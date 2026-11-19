import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { InstitutesService } from './institutes.service';
import { CreateInstituteDto, UpdateInstituteDto, ListInstitutesQueryDto } from './dto/institutes.dto';
import { CompanyJwtAuthGuard } from '../guards/company-jwt-auth.guard';
import { CurrentCompanyAdmin, CompanyAdmin } from '../decorators/current-company-admin.decorator';

@ApiTags('company-institutes')
@ApiBearerAuth('company-access-token')
@UseGuards(CompanyJwtAuthGuard)
@Controller({ path: 'company/institutes', version: '1' })
export class InstitutesController {
  constructor(private readonly institutesService: InstitutesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new institute' })
  create(
    @Body() dto: CreateInstituteDto,
    @CurrentCompanyAdmin() admin: CompanyAdmin,
  ) {
    return this.institutesService.create(dto, admin.id);
  }

  @Get()
  @ApiOperation({ summary: 'List all institutes' })
  findAll(@Query() query: ListInstitutesQueryDto) {
    return this.institutesService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get institute by ID' })
  findOne(@Param('id') id: string) {
    return this.institutesService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update institute' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateInstituteDto,
  ) {
    return this.institutesService.update(id, dto);
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Suspend an institute' })
  suspend(
    @Param('id') id: string,
    @Body('reason') reason: string | undefined,
    @CurrentCompanyAdmin() admin: CompanyAdmin,
  ) {
    return this.institutesService.suspend(id, admin.id, reason);
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reactivate a suspended institute' })
  reactivate(
    @Param('id') id: string,
    @CurrentCompanyAdmin() admin: CompanyAdmin,
  ) {
    return this.institutesService.reactivate(id, admin.id);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get institute statistics' })
  getStats(@Param('id') id: string) {
    return this.institutesService.getStats(id);
  }
}
