
import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Request,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { CertificationsService } from './certifications.service.js';

import { CreateCertificationDto } from './certifications/dto/create-certification.dto.js';
import { UpdateCertificationDto } from './certifications/dto/update-certification.dto.js';

import { JwtAuthGuard } from '../identity/guards/jwt-auth.guard.js';

@Controller('freelancer/certifications')
@UseGuards(JwtAuthGuard)
export class CertificationsController {
  constructor(
    private readonly certificationsService: CertificationsService,
  ) {}

  @Post()
  createCertification(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateCertificationDto,
  ) {
    return this.certificationsService.createCertification(
      req.user.id,
      dto,
    );
  }

  @Get()
  getMyCertifications(
    @Request() req: { user: { id: string } },
  ) {
    return this.certificationsService.getMyCertifications(
      req.user.id,
    );
  }

  @Get(':certificationId')
  getCertification(
    @Request() req: { user: { id: string } },
    @Param('certificationId', ParseUUIDPipe)
    certificationId: string,
  ) {
    return this.certificationsService.getCertification(
      req.user.id,
      certificationId,
    );
  }

  @Put(':certificationId')
  updateCertification(
    @Request() req: { user: { id: string } },
    @Param('certificationId', ParseUUIDPipe)
    certificationId: string,
    @Body() dto: UpdateCertificationDto,
  ) {
    return this.certificationsService.updateCertification(
      req.user.id,
      certificationId,
      dto,
    );
  }

  @Delete(':certificationId')
  deleteCertification(
    @Request() req: { user: { id: string } },
    @Param('certificationId', ParseUUIDPipe)
    certificationId: string,
  ) {
    return this.certificationsService.deleteCertification(
      req.user.id,
      certificationId,
    );
  }
}
