
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import { FreelancerEmploymentType } from '../../../generated/prisma/client.js';

export class UpdateEmploymentDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  jobTitle?: string;

  @IsOptional()
  @IsEnum(FreelancerEmploymentType)
  employmentType?: FreelancerEmploymentType;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;
}
