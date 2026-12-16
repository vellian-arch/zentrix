import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  ValidateNested,
  ArrayMaxSize,
  ArrayUnique,
} from 'class-validator';

import { Type } from 'class-transformer';

import { NotificationCategory } from '../../generated/prisma/client.js';

class NotificationPreferenceItemDto {
  @IsEnum(NotificationCategory)
  category: NotificationCategory;

  @IsOptional()
  @IsBoolean()
  inAppEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  emailEnabled?: boolean;
}

export class UpdateNotificationPreferencesDto {
  @IsArray()
  @ArrayMaxSize(8)
  @ArrayUnique((item: NotificationPreferenceItemDto) => item.category)
  @ValidateNested({ each: true })
  @Type(() => NotificationPreferenceItemDto)
  preferences: NotificationPreferenceItemDto[];
}