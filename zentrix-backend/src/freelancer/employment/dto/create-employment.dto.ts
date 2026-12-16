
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

export class CreateEmploymentDto {
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  companyName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  jobTitle!: string;

  @IsEnum(FreelancerEmploymentType)
  employmentType!: FreelancerEmploymentType;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsDateString()
  startDate!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;
}
