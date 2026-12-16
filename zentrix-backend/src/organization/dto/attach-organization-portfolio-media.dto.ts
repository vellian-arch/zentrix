import {
  IsInt,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';

export class AttachOrganizationPortfolioMediaDto {
  @IsUUID()
  fileId!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}