
import { IsEnum } from 'class-validator';
import { StoredFilePurpose } from '../../generated/prisma/client.js';

export class UploadFileDto {
  @IsEnum(StoredFilePurpose)
  purpose: StoredFilePurpose;
}
