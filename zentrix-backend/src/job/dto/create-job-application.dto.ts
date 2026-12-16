import {
  IsOptional,
  IsString,
  MaxLength,
  IsNumber,
  Min,
  Max,
  Matches,
  ValidateIf,
  IsDefined,
} from 'class-validator';

export class CreateJobApplicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  coverLetter?: string;

  @ValidateIf((dto: CreateJobApplicationDto) =>
    dto.currency !== undefined,
  )
  @IsDefined({
    message: 'Proposed budget is required when currency is provided.',
  })
  @IsNumber(
    { maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false },
    { message: 'Proposed budget must be a valid monetary amount.' },
  )
  @Min(0.01)
  @Max(9999999999.99)
  proposedBudget?: number;

  @ValidateIf((dto: CreateJobApplicationDto) =>
    dto.proposedBudget !== undefined,
  )
  @IsDefined({
    message: 'Currency is required when proposed budget is provided.',
  })
  @IsString()
  @Matches(/^[A-Z]{3}$/, {
    message: 'Currency must be a 3-letter uppercase currency code.',
  })
  currency?: string;
}