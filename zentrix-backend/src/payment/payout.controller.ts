import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { UserRole } from '../generated/prisma/client.js';

import { PayoutService } from './payout.service.js';

@Controller('payments/payouts')
@UseGuards(JwtAuthGuard)
export class PayoutController {
  constructor(
    private readonly payoutService: PayoutService,
  ) {}

  @Get('agreements/:agreementId/quote')
  getPayoutQuote(
    @Req() req: any,
    @Param('agreementId') agreementId: string,
  ) {
    const userId = req.user?.id ?? req.user?.userId;
    const role = req.user?.role;

    if (!userId || !role) {
      throw new UnauthorizedException(
        'Authenticated user information is missing.',
      );
    }

    if (role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only freelancers can request their payout quotes.',
      );
    }

    return this.payoutService.getPayoutQuote(
      userId,
      agreementId,
    );
  }
}
