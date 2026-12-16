
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  ArrayUnique,
  MaxLength,
  Min,
  Max,
} from 'class-validator';

import {
  FreelancerEngagementType,
  FreelancerWorkArrangement,
  FreelancerWorkingHours,
} from '../../../generated/prisma/client.js';

export class UpdateWorkPreferencesDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(FreelancerEngagementType, { each: true })
  engagementTypes?: FreelancerEngagementType[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(FreelancerWorkArrangement, { each: true })
  workArrangements?: FreelancerWorkArrangement[];

  @IsOptional()
  @IsEnum(FreelancerWorkingHours)
  workingHours?: FreelancerWorkingHours;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  minimumHourlyRate?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string | null;

  @IsOptional()
  @IsBoolean()
  willingToRelocate?: boolean;

  @IsOptional()
  @IsDateString()
  availableFrom?: string | null;
}
