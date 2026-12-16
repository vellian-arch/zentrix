import { Module } from '@nestjs/common';

import { DesController } from '../des.controller.js';
import { DesService } from '../des.service.js';

@Module({
  controllers: [DesController],
  providers: [DesService],
  exports: [DesService],
})
export class DesModule {}