
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

import { FreelancerEducationLevel } from '../../../generated/prisma/client.js';

export class CreateEducationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  institution!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  qualification!: string;

  @IsEnum(FreelancerEducationLevel)
  educationLevel!: FreelancerEducationLevel;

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
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  grade?: string;
}
