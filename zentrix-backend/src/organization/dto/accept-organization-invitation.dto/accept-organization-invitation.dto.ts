
import {
  IsNotEmpty,
  IsString,
  Matches,
} from 'class-validator';

export class AcceptOrganizationInvitationDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-f0-9]{64}$/i, {
    message: 'Invalid invitation token format.',
  })
  token: string;
}
