import {
  IsEmail,
  IsEnum,
  IsOptional,
} from 'class-validator';

import { OrganizationMemberRole } from '../../generated/prisma/client.js';

export class InviteOrganizationMemberDto {
  @IsEmail()
  invitedEmail: string;

  @IsOptional()
  @IsEnum(OrganizationMemberRole)
  role?: OrganizationMemberRole;
}