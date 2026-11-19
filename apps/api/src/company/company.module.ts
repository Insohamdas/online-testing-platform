import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';

import { CompanyAuthController } from './auth/company-auth.controller';
import { CompanyAuthService } from './auth/company-auth.service';
import { CompanyJwtStrategy } from './auth/company-jwt.strategy';

import { CompanyDashboardController } from './dashboard/company-dashboard.controller';
import { CompanyDashboardService } from './dashboard/company-dashboard.service';

import { InstitutesController } from './institutes/institutes.controller';
import { InstitutesService } from './institutes/institutes.service';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('COMPANY_JWT_SECRET'),
        signOptions: { expiresIn: '24h' },
      }),
    }),
  ],
  controllers: [
    CompanyAuthController,
    CompanyDashboardController,
    InstitutesController,
  ],
  providers: [
    CompanyAuthService,
    CompanyJwtStrategy,
    CompanyDashboardService,
    InstitutesService,
  ],
  exports: [CompanyAuthService],
})
export class CompanyModule {}
