
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

import { PaymentDisputeResolution } from '../../generated/prisma/client.js';

export class ResolvePaymentDisputeDto {
  @IsEnum(PaymentDisputeResolution)
  resolution: PaymentDisputeResolution;

  @ValidateIf(
    (dto: ResolvePaymentDisputeDto) =>
      dto.resolution === PaymentDisputeResolution.PARTIAL_REFUND ||
      dto.resolution === PaymentDisputeResolution.MUTUAL_SETTLEMENT,
  )
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  resolutionAmount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  resolutionNotes?: string;
}
