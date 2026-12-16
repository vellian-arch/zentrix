
import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Req,
  Body,
  UseGuards,
  ParseUUIDPipe,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';
import { UserRole } from '../generated/prisma/client.js';

import { ProjectDeliveryService } from './project-delivery.service.js';
import { SubmitProjectDeliveryDto } from './dto/submit-project-delivery.dto.js';
import { ReviewProjectDeliveryDto } from './dto/review-project-delivery.dto.js';
import { SetProjectDeadlineDto } from './dto/set-project-deadline.dto.js';


@Controller('payments')
@UseGuards(JwtAuthGuard)
export class ProjectDeliveryController {
  constructor(
    private readonly deliveryService: ProjectDeliveryService,
    
  ) {}

  private getUser(req: any): { id: string; role: UserRole } {
    const id = req.user?.id ?? req.user?.userId;
    const role = req.user?.role;

    if (!id || !role) {
      throw new UnauthorizedException('Authenticated user information is missing.');
    }

    return { id, role };
  }

  @Get('agreements/:agreementId/delivery')
  getDelivery(
    @Req() req: any,
    @Param('agreementId', ParseUUIDPipe) agreementId: string,
  ) {
    const user = this.getUser(req);

    return this.deliveryService.getDelivery(
      user.id,
      user.role,
      agreementId,
    );
  }
  @Patch('agreements/:agreementId/delivery/deadline')
  setProjectDeadline(
    @Req() req: any,
    @Param('agreementId', ParseUUIDPipe) agreementId: string,
    @Body() dto: SetProjectDeadlineDto,
  ) {
    const user = this.getUser(req);

    return this.deliveryService.setProjectDeadline(
      user.id,
      user.role,
      agreementId,
      dto,
    );
  }
  @Post('agreements/:agreementId/delivery/submissions')
  submitDelivery(
    @Req() req: any,
    @Param('agreementId', ParseUUIDPipe) agreementId: string,
    @Body() dto: SubmitProjectDeliveryDto,
  ) {
    const user = this.getUser(req);

    return this.deliveryService.submitDelivery(
      user.id,
      user.role,
      agreementId,
      dto,
    );
  }

  @Patch(
    'agreements/:agreementId/delivery/submissions/:submissionId/review',
  )
  reviewDelivery(
    @Req() req: any,
    @Param('agreementId', ParseUUIDPipe) agreementId: string,
    @Param('submissionId', ParseUUIDPipe) submissionId: string,
    @Body() dto: ReviewProjectDeliveryDto,
  ) {
    const user = this.getUser(req);

    return this.deliveryService.reviewDelivery(
      user.id,
      user.role,
      agreementId,
      submissionId,
      dto,
    );
  }
}


