import {
  Controller,
  Get,
  Post,
  Req,
  Body,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { UserRole } from '../generated/prisma/client.js';

import { PayoutAccountService } from './payout-account.service.js';
import { RegisterPayoutAccountDto } from './dto/register-payout-account.dto.js';

@Controller('payments/payout-accounts')
@UseGuards(JwtAuthGuard)
export class PayoutAccountController {
  constructor(
    private readonly payoutAccountService: PayoutAccountService,
  ) {}

  private getUser(req: any): { id: string; role: UserRole } {
    const id = req.user?.id ?? req.user?.userId;
    const role = req.user?.role;

    if (!id || !role) {
      throw new UnauthorizedException(
        'Authenticated user information is missing.',
      );
    }

    return { id, role };
  }

  @Post()
  registerPayoutAccount(
    @Req() req: any,
    @Body() dto: RegisterPayoutAccountDto,
  ) {
    const user = this.getUser(req);

    return this.payoutAccountService.registerPayoutAccount(
      user.id,
      dto,
    );
  }

  @Get()
  getMyPayoutAccounts(@Req() req: any) {
    const user = this.getUser(req);

    return this.payoutAccountService.getMyPayoutAccounts(
      user.id,
    );
  }

  @Post('stripe/sync')
  syncStripeAccount(@Req() req: any) {
    const user = this.getUser(req);

    return this.payoutAccountService.syncStripeAccount(
      user.id,
    );
  }
}