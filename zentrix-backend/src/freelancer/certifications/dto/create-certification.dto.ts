
import {
  IsDateString,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateCertificationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(180)
  issuingOrganization!: string;

  @IsOptional()
  @IsString()
  @MaxLength(180)
  credentialId?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  credentialUrl?: string;

  @IsOptional()
  @IsDateString()
  issuedAt?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
