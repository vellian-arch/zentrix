
import {
  Controller,
  Get,
  Post,
  Param,
  Req,
  Body,
  UseGuards,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { PaymentService } from './payment.service.js';
import { InitializeUpfrontPaymentDto } from './dto/initialize-upfront-payment.dto.js';
import { RequestPaymentRefundDto } from './dto/request-payment-refund.dto.js';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Get('agreements/:agreementId')
  getAgreement(
    @Req() req: any,
    @Param('agreementId', new ParseUUIDPipe()) agreementId: string,
  ) {
    return this.paymentService.getAgreement(
      req.user.id,
      req.user.role,
      agreementId,
    );
  }

  @Post('agreements/:agreementId/confirm')
  confirmAgreement(
    @Req() req: any,
    @Param('agreementId', new ParseUUIDPipe()) agreementId: string,
  ) {
    return this.paymentService.confirmAgreement(
      req.user.id,
      req.user.role,
      agreementId,
    );
  }

  @Post('agreements/:agreementId/upfront')
  initializeUpfrontPayment(
    @Req() req: any,
    @Param('agreementId', new ParseUUIDPipe()) agreementId: string,
    @Body() dto: InitializeUpfrontPaymentDto,
  ) {
    return this.paymentService.initializeUpfrontPayment(
      req.user.id,
      req.user.role,
      agreementId,
      dto,
    );
  }

  @Post('agreements/:agreementId/completion')
  initializeCompletionPayment(
    @Req() req: any,
    @Param('agreementId', new ParseUUIDPipe()) agreementId: string,
    @Body() dto: InitializeUpfrontPaymentDto,
  ) {
    return this.paymentService.initializeCompletionPayment(
      req.user.id,
      req.user.role,
      agreementId,
      dto,
    );
  }

  @Post('paypal/transactions/:transactionId/capture')
  capturePayPalOrder(
    @Req() req: any,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
  ) {
    return this.paymentService.capturePayPalOrder(
      req.user.id,
      req.user.role,
      transactionId,
    );
  }


  @Get('transactions')
  getMyTransactions(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.paymentService.getMyTransactions(
      req.user.id,
      req.user.role,
      page,
      limit,
    );
  }

  @Get('transactions/:transactionId/receipt')
  getTransactionReceipt(
    @Req() req: any,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
  ) {
    return this.paymentService.getTransactionReceipt(
      req.user.id,
      req.user.role,
      transactionId,
    );
  }

  @Post('transactions/:transactionId/refunds')
  requestRefund(
    @Req() req: any,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
    @Body() dto: RequestPaymentRefundDto,
  ) {
    return this.paymentService.requestRefund(
      req.user.id,
      req.user.role,
      transactionId,
      dto,
    );
  }

  @Get('transactions/:transactionId')
  getTransactionDetails(
    @Req() req: any,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
  ) {
    return this.paymentService.getTransactionDetails(
      req.user.id,
      req.user.role,
      transactionId,
    );
  }

  @Get('freelancer/projects')
  getMyActiveProjects(
    @Req() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.paymentService.getMyActiveProjects(
      req.user.id,
      req.user.role,
      page,
      limit,
      search,
    );
  }
}
