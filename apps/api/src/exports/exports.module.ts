import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ExportsController, VerifyController } from './exports.controller';
import { ExportsService } from './exports.service';
import { ExportsProcessor } from './exports.processor';

@Module({
  imports: [BullModule.registerQueue({ name: 'exports' })],
  controllers: [ExportsController, VerifyController],
  providers: [ExportsService, ExportsProcessor],
  exports: [ExportsService],
})
export class ExportsModule {}
