
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

import {
  HackathonParticipationType,
} from '../../generated/prisma/client.js';

export class CreateHackathonDto {
  @IsString()
  @MinLength(3)
  @MaxLength(180)
  title!: string;

  @IsString()
  @MinLength(30)
  @MaxLength(20000)
  description!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  rules?: string;

  @IsOptional()
  @IsString()
  @IsUrl()
  @MaxLength(500)
  bannerUrl?: string;

  @IsEnum(HackathonParticipationType)
  participationType!: HackathonParticipationType;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  maxParticipants?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  minTeamSize?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  maxTeamSize?: number;

  @IsDateString()
  registrationOpensAt!: string;

  @IsDateString()
  registrationClosesAt!: string;

  @IsDateString()
  startsAt!: string;

  @IsDateString()
  endsAt!: string;

  @IsDateString()
  submissionDeadline!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10000)
  prizeDescription?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  prizePool?: number;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;
}
