
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Max,
  MaxLength,
  Min,
  Matches,
  IsNumber,
  IsUUID,
} from 'class-validator';

import { Type } from 'class-transformer';

export class CreateFreelancerProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(180)
  headline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  professionalTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  timezone?: string;

  // Legacy profile image URL.
  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  profilePhotoUrl?: string;

  // Legacy cover image URL.
  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  coverImageUrl?: string;

  // New private storage file references.
  @IsOptional()
  @IsUUID()
  profilePhotoFileId?: string;

  @IsOptional()
  @IsUUID()
  coverImageFileId?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  website?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  linkedInUrl?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  githubUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(60)
  yearsOfExperience?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  hourlyRate?: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsBoolean()
  availability?: boolean;

  @IsOptional()
  @IsBoolean()
  profileVisibility?: boolean;
}
