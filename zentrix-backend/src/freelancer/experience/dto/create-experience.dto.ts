
import {
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  ArrayMaxSize,
  ArrayUnique,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateExperienceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  projectTitle!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  clientName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  technologies?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  projectReference?: string;

  @IsDateString()
  startedAt!: string;

  @IsOptional()
  @IsDateString()
  completedAt?: string;
}
