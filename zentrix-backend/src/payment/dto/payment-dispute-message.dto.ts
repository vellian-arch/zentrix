import { IsString, MaxLength, MinLength } from 'class-validator';

export class PaymentDisputeMessageDto {
  @IsString()
  @MinLength(2)
  @MaxLength(5000)
  description: string;
}