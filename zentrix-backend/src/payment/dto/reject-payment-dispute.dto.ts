
import { IsString, MaxLength, MinLength } from 'class-validator';

export class RejectPaymentDisputeDto {
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  reason: string;
}
