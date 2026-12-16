
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import { FreelancerEducationLevel } from '../../../generated/prisma/client.js';

export class UpdateEducationDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  institution?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  qualification?: string;

  @IsOptional()
  @IsEnum(FreelancerEducationLevel)
  educationLevel?: FreelancerEducationLevel;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  fieldOfStudy?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string | null;

  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  grade?: string;
}
