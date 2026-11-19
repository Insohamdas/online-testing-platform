import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { BullModule } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';

import { ExamController } from './exam.controller';
import { ExamService } from './exam.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('ATTEMPT_SESSION_SECRET') ?? config.get<string>('JWT_SECRET'),
        signOptions: { expiresIn: '4h' }, // Student session lasts 4 hours
      }),
    }),
    BullModule.registerQueue({ name: 'grading' }),
  ],
  controllers: [ExamController],
  providers: [ExamService],
  exports: [ExamService],
})
export class ExamModule {}
