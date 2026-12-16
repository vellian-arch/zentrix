import {
  IsString,
  MinLength,
  MaxLength,
} from 'class-validator';

export class ConfirmEmailChangeDto {
  @IsString()
  @MinLength(32)
  @MaxLength(256)
  token: string;
}