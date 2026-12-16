
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateFreelancerProfileDto } from './dto/create-freelancer-profile.dto.js';
import { UpdateFreelancerProfileDto } from './dto/update-freelancer-profile.dto.js';

import {
  Prisma,
  UserRole,
  StoredFilePurpose,
  StoredFileStatus,
  AccountStatus,
} from '../generated/prisma/client.js';

@Injectable()
export class FreelancerService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private async ensureFreelancer(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    if (user.role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only freelancer accounts can manage freelancer profiles.',
      );
    }

    if (
      user.status !== AccountStatus.ACTIVE ||
      !user.emailVerified
    ) {
      throw new ForbiddenException(
        'Your account must be active and email-verified to manage a freelancer profile.',
      );
    }

    return user;
  }

  private async validateProfileImageFiles(
    tx: Prisma.TransactionClient,
    userId: string,
    profileId: string | null,
    profilePhotoFileId?: string | null,
    coverImageFileId?: string | null,
  ) {
    if (
      profilePhotoFileId &&
      coverImageFileId &&
      profilePhotoFileId === coverImageFileId
    ) {
      throw new BadRequestException(
        'The same file cannot be used as both profile photo and cover image.',
      );
    }

    const requestedFiles: {
      fileId: string;
      purpose: StoredFilePurpose;
      slot: 'PROFILE_PHOTO' | 'COVER_IMAGE';
    }[] = [];

    if (profilePhotoFileId) {
      requestedFiles.push({
        fileId: profilePhotoFileId,
        purpose: StoredFilePurpose.PROFILE_PHOTO,
        slot: 'PROFILE_PHOTO',
      });
    }

    if (coverImageFileId) {
      requestedFiles.push({
        fileId: coverImageFileId,
        purpose: StoredFilePurpose.PROFILE_PHOTO,
        slot: 'COVER_IMAGE',
      });
    }

    // Acquire locks in a consistent order to reduce
    // deadlock risk when multiple files are attached.
    requestedFiles.sort((a, b) =>
      a.fileId.localeCompare(b.fileId),
    );

    for (const requested of requestedFiles) {
      // Lock the file row by updating it inside this
      // transaction. Competing operations must wait
      // and then recheck the file's current state.
      const lockedFile = await tx.storedFile.updateMany({
        where: {
          id: requested.fileId,
          ownerId: userId,
          purpose: requested.purpose,
          status: StoredFileStatus.AVAILABLE,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      if (lockedFile.count !== 1) {
        const fileExists = await tx.storedFile.findUnique({
          where: {
            id: requested.fileId,
          },
          select: {
            id: true,
            ownerId: true,
            purpose: true,
            status: true,
          },
        });

        if (!fileExists) {
          throw new NotFoundException(
            'The selected image file was not found.',
          );
        }

        if (fileExists.ownerId !== userId) {
          throw new ForbiddenException(
            'You can only attach files that belong to your account.',
          );
        }

        if (fileExists.purpose !== requested.purpose) {
          throw new BadRequestException(
            'The selected file does not have the correct purpose.',
          );
        }

        throw new BadRequestException(
          'The selected file is not available for use.',
        );
      }

      // Read the relationships after acquiring the lock.
      const file = await tx.storedFile.findUnique({
        where: {
          id: requested.fileId,
        },
        include: {
          profilePhotoFor: {
            select: { id: true },
          },
          profileCoverFor: {
            select: { id: true },
          },
          portfolioCoverFor: {
            select: { id: true },
          },
          portfolioMedia: {
            select: { id: true },
          },
          verificationEvidence: {
            select: { id: true },
          },
        },
      });

      if (!file) {
        throw new NotFoundException(
          'The selected image file was not found.',
        );
      }

      const attachedToAnotherProfileSlot =
        (
          file.profilePhotoFor !== null &&
          !(
            requested.slot === 'PROFILE_PHOTO' &&
            file.profilePhotoFor.id === profileId
          )
        ) ||
        (
          file.profileCoverFor !== null &&
          !(
            requested.slot === 'COVER_IMAGE' &&
            file.profileCoverFor.id === profileId
          )
        );

      const attachedToAnotherResource =
        file.portfolioCoverFor !== null ||
        file.portfolioMedia.length > 0 ||
        file.verificationEvidence.length > 0;

      if (
        attachedToAnotherProfileSlot ||
        attachedToAnotherResource
      ) {
        throw new ConflictException(
          'This file is already attached to another resource.',
        );
      }
    }
  }

  async createProfile(
    userId: string,
    dto: CreateFreelancerProfileDto,
  ) {
    await this.ensureFreelancer(userId);

    if (
      dto.hourlyRate !== undefined &&
      !dto.currency
    ) {
      throw new BadRequestException(
        'Currency is required when an hourly rate is provided.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const existingProfile =
        await tx.freelancerProfile.findUnique({
          where: { userId },
          select: { id: true },
        });

      if (existingProfile) {
        throw new ConflictException(
          'You already have a freelancer profile.',
        );
      }

      await this.validateProfileImageFiles(
        tx,
        userId,
        null,
        dto.profilePhotoFileId,
        dto.coverImageFileId,
      );

      const {
        profilePhotoFileId,
        coverImageFileId,
        profilePhotoUrl,
        coverImageUrl,
        ...profileFields
      } = dto;

      return tx.freelancerProfile.create({
        data: {
          ...profileFields,

          user: {
            connect: { id: userId },
          },

          profilePhotoUrl: profilePhotoFileId
            ? null
            : profilePhotoUrl,

          coverImageUrl: coverImageFileId
            ? null
            : coverImageUrl,

          ...(profilePhotoFileId
            ? {
                profilePhotoFile: {
                  connect: { id: profilePhotoFileId },
                },
              }
            : {}),

          ...(coverImageFileId
            ? {
                coverImageFile: {
                  connect: { id: coverImageFileId },
                },
              }
            : {}),
        },
        include: {
          profilePhotoFile: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
            },
          },
          coverImageFile: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
            },
          },
        },
      });
    });
  }

  async getMyProfile(userId: string) {
    await this.ensureFreelancer(userId);

    const profile =
      await this.prisma.freelancerProfile.findUnique({
        where: { userId },
        include: {
          profilePhotoFile: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
            },
          },
          coverImageFile: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
            },
          },
        },
      });

    if (!profile) {
      throw new NotFoundException(
        'Freelancer profile not found.',
      );
    }

    return profile;
  }

  async updateProfile(
    userId: string,
    dto: UpdateFreelancerProfileDto,
  ) {
    await this.ensureFreelancer(userId);

    return this.prisma.$transaction(async (tx) => {
      const existingProfile =
        await tx.freelancerProfile.findUnique({
          where: { userId },
        });

      if (!existingProfile) {
        throw new NotFoundException(
          'Freelancer profile not found. Create one first.',
        );
      }

      const nextHourlyRate =
        dto.hourlyRate !== undefined
          ? dto.hourlyRate
          : existingProfile.hourlyRate?.toNumber();

      const nextCurrency =
        dto.currency !== undefined
          ? dto.currency
          : existingProfile.currency;

      if (
        nextHourlyRate !== undefined &&
        nextHourlyRate !== null &&
        !nextCurrency
      ) {
        throw new BadRequestException(
          'Currency is required when an hourly rate is provided.',
        );
      }

      await this.validateProfileImageFiles(
        tx,
        userId,
        existingProfile.id,
        dto.profilePhotoFileId,
        dto.coverImageFileId,
      );

      const {
        profilePhotoFileId,
        coverImageFileId,
        profilePhotoUrl,
        coverImageUrl,
        ...profileFields
      } = dto;

      const data: Prisma.FreelancerProfileUpdateInput = {
        ...profileFields,
      };

      if (profilePhotoFileId !== undefined) {
        data.profilePhotoFile =
          profilePhotoFileId === null
            ? { disconnect: true }
            : {
                connect: {
                  id: profilePhotoFileId,
                },
              };

        data.profilePhotoUrl = null;
      } else if (profilePhotoUrl !== undefined) {
        data.profilePhotoFile = {
          disconnect: true,
        };

        data.profilePhotoUrl = profilePhotoUrl;
      }

      if (coverImageFileId !== undefined) {
        data.coverImageFile =
          coverImageFileId === null
            ? { disconnect: true }
            : {
                connect: {
                  id: coverImageFileId,
                },
              };

        data.coverImageUrl = null;
      } else if (coverImageUrl !== undefined) {
        data.coverImageFile = {
          disconnect: true,
        };

        data.coverImageUrl = coverImageUrl;
      }

      return tx.freelancerProfile.update({
        where: { userId },
        data,
        include: {
          profilePhotoFile: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
            },
          },
          coverImageFile: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
            },
          },
        },
      });
    });
  }

  async deactivateProfile(userId: string) {
    await this.ensureFreelancer(userId);

    const profile =
      await this.prisma.freelancerProfile.findUnique({
        where: { userId },
        select: {
          id: true,
          profileVisibility: true,
        },
      });

    if (!profile) {
      throw new NotFoundException(
        'Freelancer profile not found.',
      );
    }

    if (!profile.profileVisibility) {
      throw new ConflictException(
        'Your freelancer profile is already deactivated.',
      );
    }

    await this.prisma.freelancerProfile.update({
      where: { userId },
      data: {
        profileVisibility: false,
      },
    });

    return {
      message: 'Freelancer profile deactivated successfully.',
      profileVisibility: false,
    };
  }

  async reactivateProfile(userId: string) {
    await this.ensureFreelancer(userId);

    const profile =
      await this.prisma.freelancerProfile.findUnique({
        where: { userId },
        select: {
          id: true,
          profileVisibility: true,
        },
      });

    if (!profile) {
      throw new NotFoundException(
        'Freelancer profile not found.',
      );
    }

    if (profile.profileVisibility) {
      throw new ConflictException(
        'Your freelancer profile is already active.',
      );
    }

    await this.prisma.freelancerProfile.update({
      where: { userId },
      data: {
        profileVisibility: true,
      },
    });

    return {
      message: 'Freelancer profile reactivated successfully.',
      profileVisibility: true,
    };
  }

  async updateAvailability(
    userId: string,
    availability: boolean,
  ) {
    await this.ensureFreelancer(userId);

    if (typeof availability !== 'boolean') {
      throw new BadRequestException(
        'Availability must be true or false.',
      );
    }

    const profile =
      await this.prisma.freelancerProfile.findUnique({
        where: { userId },
        select: { id: true },
      });

    if (!profile) {
      throw new NotFoundException(
        'Freelancer profile not found.',
      );
    }

    const updatedProfile =
      await this.prisma.freelancerProfile.update({
        where: { userId },
        data: { availability },
        select: {
          id: true,
          availability: true,
          profileVisibility: true,
        },
      });

    return {
      message: 'Freelancer availability updated successfully.',
      ...updatedProfile,
    };
  }

  async deleteProfile(userId: string) {
    await this.ensureFreelancer(userId);

    throw new BadRequestException(
      'Permanent freelancer profile deletion is disabled. Use the profile deactivation endpoint instead. Your verification and professional history are preserved.',
    );
  }
}
