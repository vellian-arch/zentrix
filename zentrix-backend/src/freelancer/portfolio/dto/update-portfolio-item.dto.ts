
import {
  PartialType,
  OmitType,
} from '@nestjs/mapped-types';

import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsUUID,
} from 'class-validator';

import { CreatePortfolioItemDto } from './create-portfolio-item.dto.js';

export class UpdatePortfolioItemDto extends PartialType(
  OmitType(
    CreatePortfolioItemDto,
    ['coverImageFileId', 'mediaFileIds'] as const,
  ),
) {
  // Supply a UUID to replace the cover.
  // Supply null to remove the stored cover.
  @IsOptional()
  @IsUUID('4')
  coverImageFileId?: string | null;

  // Supply file IDs to replace the entire gallery.
  // Supply an empty array to clear the gallery.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  mediaFileIds?: string[];
}
