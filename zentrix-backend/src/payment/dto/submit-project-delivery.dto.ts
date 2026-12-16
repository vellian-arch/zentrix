import {
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ArrayMaxSize,
  ArrayUnique,
  MinLength,
} from 'class-validator';

export class SubmitProjectDeliveryDto {
  @IsString()
  @MinLength(2)
  @MaxLength(10000)
  message!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  fileIds?: string[];
}