
import {
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import { RepositoryVisibility } from '../../../generated/prisma/client.js';

export class UpdateRepositoryDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'Repository name cannot be empty.' })
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsString()
  readme?: string;

  @IsOptional()
  @IsEnum(RepositoryVisibility)
  visibility?: RepositoryVisibility;
}
