
import { Type } from 'class-transformer';

import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  Matches,
} from 'class-validator';

import {
  FreelancerEmploymentType,
  FreelancerWorkArrangement,
} from '../../generated/prisma/client.js';

export class UpdateOrganizationHiringPreferencesDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(FreelancerEmploymentType, { each: true })
  employmentTypes?: FreelancerEmploymentType[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(FreelancerWorkArrangement, { each: true })
  workArrangements?: FreelancerWorkArrangement[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  experienceLevels?: string[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  requiredSkills?: string[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  preferredCountries?: string[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  preferredCities?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999)
  minimumSalary?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999)
  maximumSalary?: number;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  salaryCurrency?: string;

  @IsOptional()
  @IsString()
  @IsIn(['HOURLY', 'MONTHLY', 'ANNUAL', 'PROJECT'])
  salaryPeriod?: string;

  @IsOptional()
  @IsBoolean()
  requirePortfolio?: boolean;

  @IsOptional()
  @IsBoolean()
  requireVerifiedFreelancer?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  hiringNotes?: string;
}
