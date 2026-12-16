import { Module } from '@nestjs/common';

import { EmploymentController } from '../employment.controller.js';
import { EmploymentService } from '../employment.service.js';

@Module({
  controllers: [EmploymentController],
  providers: [EmploymentService],
  exports: [EmploymentService],
})
export class EmploymentModule {}