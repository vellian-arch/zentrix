import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { PaymentDisputeService } from './payment-dispute.service.js';
import { RejectPaymentDisputeDto } from './dto/reject-payment-dispute.dto.js';
import { CreatePaymentDisputeDto } from './dto/create-payment-dispute.dto.js';
import { PaymentDisputeMessageDto } from './dto/payment-dispute-message.dto.js';
import { ResolvePaymentDisputeDto } from './dto/resolve-payment-dispute.dto.js';
import { AttachPaymentDisputeEvidenceDto } from './dto/attach-payment-dispute-evidence.dto.js';
import { PaymentDisputeStatus } from '../generated/prisma/client.js';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentDisputeController {
  constructor(
    private readonly disputeService: PaymentDisputeService,
  ) {}

  private getUser(req: any) {
    const userId = req.user?.id ?? req.user?.userId;
    const role = req.user?.role;

    if (!userId || !role) {
      throw new BadRequestException(
        'Authenticated user information is missing.',
      );
    }

    return { userId, role };
  }

  @Post('agreements/:agreementId/disputes')
  createDispute(
    @Req() req: any,
    @Param('agreementId', new ParseUUIDPipe()) agreementId: string,
    @Body() dto: CreatePaymentDisputeDto,
  ) {
    const user = this.getUser(req);

    return this.disputeService.createDispute(
      user.userId,
      user.role,
      agreementId,
      dto,
    );
  }

  @Get('disputes')
  getMyDisputes(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const user = this.getUser(req);

    return this.disputeService.getMyDisputes(
      user.userId,
      user.role,
      page === undefined ? 1 : Number(page),
      limit === undefined ? 20 : Number(limit),
    );
  }

  @Get('disputes/:disputeId')
  getDispute(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
  ) {
    const user = this.getUser(req);

    return this.disputeService.getDispute(
      user.userId,
      user.role,
      disputeId,
    );
  }

  @Post('disputes/:disputeId/messages')
  addMessage(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
    @Body() dto: PaymentDisputeMessageDto,
  ) {
    const user = this.getUser(req);

    return this.disputeService.addMessage(
      user.userId,
      user.role,
      disputeId,
      dto,
    );
  }

  @Post('disputes/:disputeId/evidence')
  addEvidence(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
    @Body() dto: AttachPaymentDisputeEvidenceDto,
  ) {
    const user = this.getUser(req);

    return this.disputeService.addEvidence(
      user.userId,
      user.role,
      disputeId,
      dto,
    );
  }

  @Get('disputes/:disputeId/evidence/:evidenceId/download')
  getEvidenceDownloadLink(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
    @Param('evidenceId', new ParseUUIDPipe()) evidenceId: string,
  ) {
    const user = this.getUser(req);

    return this.disputeService.getEvidenceDownloadLink(
      user.userId,
      user.role,
      disputeId,
      evidenceId,
    );
  }

  @Post('disputes/:disputeId/withdraw')
  withdrawDispute(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
  ) {
    const user = this.getUser(req);

    return this.disputeService.withdrawDispute(
      user.userId,
      user.role,
      disputeId,
    );
  }

  @Get('admin/disputes')
  listAllDisputes(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: PaymentDisputeStatus,
  ) {
    const user = this.getUser(req);

    if (
      status &&
      !Object.values(PaymentDisputeStatus).includes(status)
    ) {
      throw new BadRequestException('Invalid dispute status.');
    }

    return this.disputeService.listAllDisputes(
      user.userId,
      page === undefined ? 1 : Number(page),
      limit === undefined ? 20 : Number(limit),
      status,
    );
  }

  @Get('admin/disputes/:disputeId')
  getAdminDispute(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
  ) {
    const user = this.getUser(req);

    return this.disputeService.getAdminDispute(
      user.userId,
      disputeId,
    );
  }

  @Patch('admin/disputes/:disputeId/review')
  reviewDispute(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
    @Body()
    body: {
      status: PaymentDisputeStatus;
      description: string;
    },
  ) {
    const user = this.getUser(req);

    if (
      !body ||
      typeof body.description !== 'string' ||
      body.description.trim().length < 2 ||
      body.description.length > 5000
    ) {
      throw new BadRequestException(
        'A review description between 2 and 5000 characters is required.',
      );
    }

    return this.disputeService.reviewDispute(
      user.userId,
      disputeId,
      body.status,
      body.description.trim(),
    );
  }

  @Patch('admin/disputes/:disputeId/reject')
  rejectDispute(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
    @Body() dto: RejectPaymentDisputeDto,
  ) {
    const user = this.getUser(req);

    return this.disputeService.rejectDispute(
      user.userId,
      disputeId,
      dto,
    );
  }

  @Patch('admin/disputes/:disputeId/resolve')
  resolveDispute(
    @Req() req: any,
    @Param('disputeId', new ParseUUIDPipe()) disputeId: string,
    @Body() dto: ResolvePaymentDisputeDto,
  ) {
    const user = this.getUser(req);

    return this.disputeService.resolveDispute(
      user.userId,
      disputeId,
      dto,
    );
  }
}