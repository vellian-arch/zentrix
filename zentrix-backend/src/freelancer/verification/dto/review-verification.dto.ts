
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Matches,
  ValidateIf,
} from 'class-validator';

import {
  FreelancerVerificationStatus,
} from '../../../generated/prisma/client.js';

export class ReviewVerificationDto {
  @IsIn([
    FreelancerVerificationStatus.APPROVED,
    FreelancerVerificationStatus.REJECTED,
  ])
  status!: FreelancerVerificationStatus;

  // Required when rejecting a verification submission.
  @ValidateIf(
    (dto: ReviewVerificationDto) =>
      dto.status === FreelancerVerificationStatus.REJECTED,
  )
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  @Matches(/\S/, {
    message: 'Review notes cannot contain only whitespace.',
  })
  reviewNotes!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @Matches(/\S/, {
    message: 'Additional notes cannot contain only whitespace.',
  })
  additionalNotes?: string;
}
