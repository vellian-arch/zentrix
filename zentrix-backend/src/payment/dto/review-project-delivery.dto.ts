import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ReviewProjectDeliveryDto {
  @IsIn(['APPROVE', 'REQUEST_REVISION'])
  decision!: 'APPROVE' | 'REQUEST_REVISION';

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(5000)
  reviewNotes?: string;
}