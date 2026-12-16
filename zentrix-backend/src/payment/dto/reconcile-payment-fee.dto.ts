import {
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

export class ReconcilePaymentFeeDto {
  @IsNumberString(
    { no_symbols: false },
    { message: 'Fee amount must be a valid decimal number.' },
  )
  @Matches(/^\d{1,10}(\.\d{1,2})?$/, {
    message: 'Fee amount must have at most 2 decimal places.',
  })
  feeAmount!: string;

  @IsOptional()
  @IsNumberString(
    { no_symbols: false },
    { message: 'Provider net amount must be a valid decimal number.' },
  )
  @Matches(/^\d{1,10}(\.\d{1,2})?$/, {
    message: 'Provider net amount must have at most 2 decimal places.',
  })
  netAmount?: string;

  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Za-z]{3}$/)
  currency!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, {
    message: 'Reason must contain at least one non-whitespace character.',
  })
  @MaxLength(1000)
  reason!: string;
}
