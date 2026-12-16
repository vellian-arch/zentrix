import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';

import { PaymentDisputeReason } from '../../generated/prisma/client.js';

export class CreatePaymentDisputeDto {
  @IsEnum(PaymentDisputeReason)
  reason: PaymentDisputeReason;

  @IsString()
  @MinLength(20)
  @MaxLength(5000)
  description: string;
}