import {
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole } from '../generated/prisma/client.js';

export async function getFreelancerProfileId(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      status: true,
      emailVerified: true,
      freelancerProfile: {
        select: { id: true },
      },
    },
  });

  if (!user) {
    throw new NotFoundException('User account not found.');
  }

  if (user.role !== UserRole.FREELANCER) {
    throw new ForbiddenException(
      'Only freelancer accounts can manage these records.',
    );
  }

  if (user.status !== 'ACTIVE' || !user.emailVerified) {
    throw new ForbiddenException(
      'Your account must be active and email-verified.',
    );
  }

  if (!user.freelancerProfile) {
    throw new NotFoundException(
      'Freelancer profile not found. Create your profile first.',
    );
  }

  return user.freelancerProfile.id;
}