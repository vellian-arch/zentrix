
import { PartialType, OmitType } from '@nestjs/mapped-types';
import { IsOptional, IsUUID } from 'class-validator';

import { CreateFreelancerProfileDto } from './create-freelancer-profile.dto.js';

export class UpdateFreelancerProfileDto extends PartialType(
  OmitType(
    CreateFreelancerProfileDto,
    ['profilePhotoFileId', 'coverImageFileId'] as const,
  ),
) {
  @IsOptional()
  @IsUUID()
  profilePhotoFileId?: string | null;

  @IsOptional()
  @IsUUID()
  coverImageFileId?: string | null;
}
