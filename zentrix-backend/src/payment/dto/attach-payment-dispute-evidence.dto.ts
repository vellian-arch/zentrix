import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class AttachPaymentDisputeEvidenceDto {
  @IsUUID()
  fileId: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
