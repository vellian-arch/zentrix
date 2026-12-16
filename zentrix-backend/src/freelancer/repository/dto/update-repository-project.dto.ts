
import { Type } from 'class-transformer';

import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import {
  RepositoryLinkType,
  RepositoryProjectStatus,
  RepositoryVisibility,
} from '../../../generated/prisma/client.js';

export class UpdateRepositoryProjectLinkDto {
  @IsEnum(RepositoryLinkType)
  type!: RepositoryLinkType;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  label?: string;

  @IsUrl({ require_protocol: true })
  @MaxLength(1000)
  url!: string;
}

export class UpdateRepositoryProjectDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'Project title cannot be empty.' })
  @MaxLength(180)
  title?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'Project description cannot be empty.' })
  @MaxLength(10000)
  description?: string;

  @IsOptional()
  @IsString()
  readme?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  primaryLanguage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  license?: string;

  @IsOptional()
  @IsEnum(RepositoryProjectStatus)
  status?: RepositoryProjectStatus;

  @IsOptional()
  @IsEnum(RepositoryVisibility)
  visibility?: RepositoryVisibility;

  @IsOptional()
  @IsDateString()
  startedAt?: string;

  @IsOptional()
  @IsDateString()
  completedAt?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  technologies?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => UpdateRepositoryProjectLinkDto)
  links?: UpdateRepositoryProjectLinkDto[];
}
