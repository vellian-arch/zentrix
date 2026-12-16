import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
} from 'class-validator';

export enum RegistrationRole {
  FREELANCER = 'FREELANCER',
  COMPANY = 'COMPANY',
  INDIVIDUAL_CLIENT = 'INDIVIDUAL_CLIENT',
}

export class RegisterDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName: string;

  @IsEnum(RegistrationRole)
  role: RegistrationRole;
}