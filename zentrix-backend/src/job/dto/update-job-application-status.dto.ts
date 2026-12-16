
import {
  IsDefined,
  IsEnum,
  IsNumber,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

import { Type } from 'class-transformer';

import { JobApplicationStatus } from '../../generated/prisma/client.js';

export class UpdateJobApplicationStatusDto {
  @IsEnum(JobApplicationStatus)
  status: JobApplicationStatus;

  @ValidateIf(
    (dto: UpdateJobApplicationStatusDto) =>
      dto.status === JobApplicationStatus.ACCEPTED,
  )
  @IsDefined({
    message: 'The agreed amount is required when accepting an application.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9999999999.99)
  agreedAmount?: number;

  @ValidateIf(
    (dto: UpdateJobApplicationStatusDto) =>
      dto.status === JobApplicationStatus.ACCEPTED,
  )
  @IsDefined({
    message: 'The currency is required when accepting an application.',
  })
  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/, {
    message: 'Currency must be a three-letter uppercase ISO currency code.',
  })
  currency?: string;
}
