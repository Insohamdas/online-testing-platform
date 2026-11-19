import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { AttemptsController } from './attempts.controller';
import { AttemptsService } from './attempts.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'grading' }),
  ],
  controllers: [AttemptsController],
  providers: [AttemptsService],
  exports: [AttemptsService],
})
export class AttemptsModule {}
