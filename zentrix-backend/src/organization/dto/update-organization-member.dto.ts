
import { IsEnum } from 'class-validator';

import {
  OrganizationMemberRole,
} from '../../generated/prisma/client.js';

export class UpdateOrganizationMemberDto {
  @IsEnum(OrganizationMemberRole)
  role: OrganizationMemberRole;
}
