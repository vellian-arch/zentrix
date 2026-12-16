import { Module } from '@nestjs/common';

import { WorkPreferencesController } from '../work-preferences.controller.js';
import { WorkPreferencesService } from '../work-preferences.service.js';

@Module({
  controllers: [WorkPreferencesController],
  providers: [WorkPreferencesService],
  exports: [WorkPreferencesService],
})
export class WorkPreferencesModule {}