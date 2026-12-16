
import {
  Controller,
  Get,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { Request } from 'express';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

import { NotificationsService } from './notifications.service.js';

import { NotificationQueryDto } from './dto/notification-query.dto.js';

import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    userId: string;
    email: string;
    role: string;
  };
}

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  @Get()
  getMyNotifications(
    @Req() request: AuthenticatedRequest,
    @Query() query: NotificationQueryDto,
  ) {
    return this.notificationsService.getMyNotifications(
      request.user.id,
      query,
    );
  }

  @Get('unread-count')
  getUnreadCount(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notificationsService.getUnreadCount(
      request.user.id,
    );
  }

  @Get('preferences')
  getPreferences(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notificationsService.getPreferences(
      request.user.id,
    );
  }

  @Patch('preferences')
  updatePreferences(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationsService.updatePreferences(
      request.user.id,
      dto,
    );
  }

  @Patch('read-all')
  markAllAsRead(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notificationsService.markAllAsRead(
      request.user.id,
    );
  }

  @Patch(':id/read')
  markAsRead(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notificationsService.markAsRead(
      request.user.id,
      id,
    );
  }

  @Delete(':id')
  deleteNotification(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notificationsService.deleteNotification(
      request.user.id,
      id,
    );
  }
}
