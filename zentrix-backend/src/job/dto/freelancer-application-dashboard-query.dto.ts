import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

import { JobApplicationStatus } from '../../generated/prisma/client.js';

export class FreelancerApplicationDashboardQueryDto {
  @IsOptional()
  @IsEnum(JobApplicationStatus, {
    message: 'Invalid application status.',
  })
  status?: JobApplicationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(100, {
    message: 'Search term must not exceed 100 characters.',
  })
  search?: string;
}