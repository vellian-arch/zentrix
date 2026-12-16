
import {
  IsString,
  IsOptional,
  IsUrl,
  IsEnum,
  IsEmail,
  IsBoolean,
  Length,
  MaxLength,
  Matches,
} from 'class-validator';

import { OrganizationType } from '../../generated/prisma/client.js';

export class UpdateOrganizationDto {
  @IsOptional()
  @IsString()
  @Length(2, 150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  legalName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  website?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  logoUrl?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  linkedInUrl?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  githubUrl?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  xUrl?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  facebookUrl?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  instagramUrl?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(255)
  youtubeUrl?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{2}$/)
  countryCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  businessAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  industry?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  companySize?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  contactEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  contactPhone?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @IsBoolean()
  isHiring?: boolean;

  @IsOptional()
  @IsEnum(OrganizationType)
  type?: OrganizationType;
}