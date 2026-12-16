
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

import {
  FreelancerVerificationType,
  FreelancerVerificationLevel,
} from '../../../generated/prisma/client.js';

export class CreateVerificationDto {
  @IsEnum(FreelancerVerificationType)
  type!: FreelancerVerificationType;

  // Required for:
  // EMPLOYMENT
  // EDUCATION
  // PROFESSIONAL_CERTIFICATION
  // PROJECT_EXPERIENCE
  //
  // Must be omitted for IDENTITY verification.
  // The service enforces this conditional requirement.
  @IsOptional()
  @IsUUID('4')
  recordId?: string;

  @IsOptional()
  @IsEnum(FreelancerVerificationLevel)
  level?: FreelancerVerificationLevel;

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(180)
  @Matches(/\S/, {
    message: 'Title must contain at least one non-whitespace character.',
  })
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  @Matches(/\S/, {
    message: 'Issuing organization cannot contain only whitespace.',
  })
  issuingOrganization?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  credentialNumber?: string;

  @IsOptional()
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
  })
  @MaxLength(500)
  credentialUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  evidenceFileIds?: string[];

  @IsOptional()
  @IsDateString()
  issuedAt?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
