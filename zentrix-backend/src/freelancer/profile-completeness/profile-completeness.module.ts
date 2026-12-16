import { Module } from '@nestjs/common';

import { ProfileCompletenessController } from './profile-completeness.controller.js';
import { ProfileCompletenessService } from './profile-completeness.service.js';

@Module({
  controllers: [ProfileCompletenessController],
  providers: [ProfileCompletenessService],
  exports: [ProfileCompletenessService],
})
export class ProfileCompletenessModule {}