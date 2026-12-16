
import {
  IsEnum,
  IsString,
  Length,
  MaxLength,
  Matches,
} from 'class-validator';

import { PaymentProvider } from '../../generated/prisma/client.js';

export class InitializeUpfrontPaymentDto {
  @IsEnum(PaymentProvider)
  provider: PaymentProvider;

  @IsString()
  @Length(16, 255)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  idempotencyKey: string;
}
