
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator';

import { PaymentProvider } from '../../generated/prisma/client.js';

export class RegisterPayoutAccountDto {
  @IsEnum(PaymentProvider)
  provider!: PaymentProvider;

  @IsOptional()
  @IsString()
  @Length(2, 2)
  @Matches(/^[A-Z]{2}$/)
  country?: string;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ValidateIf((dto: RegisterPayoutAccountDto) =>
    dto.provider === PaymentProvider.PAYPAL,
  )
  @IsEmail()
  recipientEmail?: string;
}
