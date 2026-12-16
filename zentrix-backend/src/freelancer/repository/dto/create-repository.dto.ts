import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { RepositoryVisibility } from '../../../generated/prisma/client.js';

export class CreateRepositoryDto {
  @IsString()
  @MaxLength(150)
  name!: string;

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