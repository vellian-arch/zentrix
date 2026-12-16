import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { OrganizationReviewStatus } from '../../generated/prisma/client.js';

export class ModerateOrganizationReviewDto {
  @IsEnum(OrganizationReviewStatus)
  status!: OrganizationReviewStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @ValidateIf((_, value) => value !== undefined)
  moderationNotes?: string;
}