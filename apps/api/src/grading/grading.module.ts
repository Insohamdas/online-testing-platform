import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { GradingProcessor } from './grading.processor';
import { GradingService } from './grading.service';
import { GradingController } from './grading.controller';

@Module({
  imports: [BullModule.registerQueue({ name: 'grading' })],
  controllers: [GradingController],
  providers: [GradingProcessor, GradingService],
  exports: [GradingService],
})
export class GradingModule {}
