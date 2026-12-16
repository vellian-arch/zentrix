
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import {
  OrganizationVerificationSubmissionStatus,
} from '../../../generated/prisma/client.js';

export class ReviewOrganizationVerificationDto {
  @IsEnum(OrganizationVerificationSubmissionStatus)
  status: OrganizationVerificationSubmissionStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewNotes?: string;
}
