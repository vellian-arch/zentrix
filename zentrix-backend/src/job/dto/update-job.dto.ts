
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsBoolean,
  Max,
  Min,
  MaxLength,
  MinLength,
  ValidateNested,
  ArrayMaxSize,
  ArrayUnique,
} from 'class-validator';
import { Type } from 'class-transformer';

import {
  FreelancerEmploymentType,
  FreelancerWorkArrangement,
  SkillProficiency,
  JobExperienceLevel,
  JobCompensationType,
} from '../../generated/prisma/client.js';

class JobSkillUpdateDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsEnum(SkillProficiency)
  requiredProficiency?: SkillProficiency;
}

export class UpdateJobDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(180)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  summary?: string;

  @IsOptional()
  @IsString()
  @MinLength(30)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  responsibilities?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  qualifications?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  benefits?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  applicationInstructions?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  applicationMethod?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  openings?: number;

  @IsOptional()
  @IsEnum(FreelancerEmploymentType)
  employmentType?: FreelancerEmploymentType;

  @IsOptional()
  @IsEnum(FreelancerWorkArrangement)
  workArrangement?: FreelancerWorkArrangement;

  @IsOptional()
  @IsEnum(JobExperienceLevel)
  experienceLevel?: JobExperienceLevel;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  countryCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @IsOptional()
  @IsBoolean()
  isRemote?: boolean;

  @IsOptional()
  @IsEnum(JobCompensationType)
  compensationType?: JobCompensationType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  minimumBudget?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maximumBudget?: number;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  salaryPeriod?: string;

  @IsOptional()
  @IsDateString()
  applicationDeadline?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique((skill: JobSkillUpdateDto) =>
    skill.name?.trim().toLowerCase(),
  )
  @ValidateNested({ each: true })
  @Type(() => JobSkillUpdateDto)
  requiredSkills?: JobSkillUpdateDto[];
}
