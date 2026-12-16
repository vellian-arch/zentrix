import { Module } from '@nestjs/common';
import { VerificationService } from './verification.service.js';
import { VerificationController } from './verification.controller.js';

@Module({
  providers: [VerificationService],
  controllers: [VerificationController]
})
export class VerificationModule {}
