
import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
  InternalServerErrorException,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';

import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import { randomUUID, createHash } from 'node:crypto';
import { fileTypeFromBuffer } from 'file-type';

import {
  AccountStatus,
  StoredFilePurpose,
  StoredFileStatus,
  UserRole,
  FreelancerVerificationStatus,
  OrganizationMemberRole,
  OrganizationMemberStatus,
} from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const SIGNED_URL_EXPIRY_SECONDS = 300;

const ALLOWED_FILE_TYPES = new Map<string, string>([
  ['application/pdf', 'pdf'],
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const ALLOWED_PUBLIC_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const ROLE_PURPOSES: Record<UserRole, StoredFilePurpose[]> = {
  [UserRole.FREELANCER]: [
    StoredFilePurpose.VERIFICATION_EVIDENCE,
    StoredFilePurpose.DISPUTE_EVIDENCE,
    StoredFilePurpose.PROFILE_PHOTO,
    StoredFilePurpose.PORTFOLIO_MEDIA,
    StoredFilePurpose.PROJECT_ATTACHMENT,
    StoredFilePurpose.CONTRACT,
  ],

  [UserRole.COMPANY]: [
  StoredFilePurpose.ORGANIZATION_DOCUMENT,
  StoredFilePurpose.ORGANIZATION_PORTFOLIO_MEDIA,
  StoredFilePurpose.DISPUTE_EVIDENCE,
  StoredFilePurpose.PROJECT_ATTACHMENT,
  StoredFilePurpose.CONTRACT,
],
  [UserRole.INDIVIDUAL_CLIENT]: [
    StoredFilePurpose.DISPUTE_EVIDENCE,
    StoredFilePurpose.PROJECT_ATTACHMENT,
    StoredFilePurpose.CONTRACT,
  ],

  [UserRole.ADMIN]: [
    StoredFilePurpose.OTHER,
  ],
};

const PROTECTED_VERIFICATION_STATUSES: FreelancerVerificationStatus[] = [
  FreelancerVerificationStatus.PENDING,
  FreelancerVerificationStatus.UNDER_REVIEW,
  FreelancerVerificationStatus.APPROVED,
];

@Injectable()
export class StorageService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StorageService.name);

  private reconciliationTimer?: ReturnType<typeof setInterval>;
  private reconciliationRunning = false;

  private readonly RECONCILIATION_INTERVAL_MS = 5 * 60 * 1000;
  private readonly STALE_OPERATION_MINUTES = 30;

  private readonly s3: S3Client;
  private readonly bucket: string;

  constructor(
    private readonly prisma: PrismaService,
  ) {
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    const bucket = process.env.R2_BUCKET_NAME;

    if (
      !accountId ||
      !accessKeyId ||
      !secretAccessKey ||
      !bucket
    ) {
      throw new Error(
        'Cloudflare R2 environment configuration is incomplete.',
      );
    }

    this.bucket = bucket;

    this.s3 = new S3Client({
      region: process.env.R2_REGION || 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
      forcePathStyle: true,
    });
  }

  // --------------------------------------------------
  // LIFECYCLE
  // --------------------------------------------------

  onModuleInit() {
    void this.reconcileStorageOperations();

    this.reconciliationTimer = setInterval(() => {
      void this.reconcileStorageOperations();
    }, this.RECONCILIATION_INTERVAL_MS);
  }

  onModuleDestroy() {
    if (this.reconciliationTimer) {
      clearInterval(this.reconciliationTimer);
    }

    this.s3.destroy();
  }

  // --------------------------------------------------
  // STORAGE RECONCILIATION
  // --------------------------------------------------

  private async reconcileStorageOperations(): Promise<void> {
    if (this.reconciliationRunning) {
      return;
    }

    this.reconciliationRunning = true;

    try {
      const staleBefore = new Date(
        Date.now() -
          this.STALE_OPERATION_MINUTES * 60 * 1000,
      );

      await this.reconcileStaleDeletions(staleBefore);
      await this.reconcileStaleUploads(staleBefore);
    } catch (error) {
      this.logger.error(
        'Storage reconciliation could not complete.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.reconciliationRunning = false;
    }
  }

  private async reconcileStaleDeletions(
    staleBefore: Date,
  ): Promise<void> {
    const staleFiles = await this.prisma.storedFile.findMany({
      where: {
        status: StoredFileStatus.DELETING,
        updatedAt: {
          lte: staleBefore,
        },
      },
      select: {
        id: true,
        bucket: true,
        objectKey: true,
        updatedAt: true,
      },
      orderBy: {
        updatedAt: 'asc',
      },
      take: 100,
    });

    for (const file of staleFiles) {
      try {
        await this.s3.send(
          new DeleteObjectCommand({
            Bucket: file.bucket,
            Key: file.objectKey,
          }),
        );

        const finalized = await this.prisma.storedFile.updateMany({
          where: {
            id: file.id,
            status: StoredFileStatus.DELETING,
            updatedAt: file.updatedAt,
          },
          data: {
            status: StoredFileStatus.DELETED,
            deletedAt: new Date(),
          },
        });

        if (finalized.count === 1) {
          this.logger.log(
            `Recovered stale deletion for file ${file.id}.`,
          );
        }
      } catch {
        this.logger.warn(
          `Could not recover deletion for file ${file.id}. It will be retried.`,
        );
      }
    }
  }

  private async reconcileStaleUploads(
    staleBefore: Date,
  ): Promise<void> {
    const staleFiles = await this.prisma.storedFile.findMany({
      where: {
        status: StoredFileStatus.PENDING,
        createdAt: {
          lte: staleBefore,
        },
      },
      select: {
        id: true,
        bucket: true,
        objectKey: true,
        ownerId: true,
        checksumSha256: true,
        sizeBytes: true,
        updatedAt: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
      take: 100,
    });

    for (const file of staleFiles) {
      try {
        let head;

        try {
          head = await this.s3.send(
            new HeadObjectCommand({
              Bucket: file.bucket,
              Key: file.objectKey,
            }),
          );
        } catch (error) {
          if (this.isConfirmedMissingObject(error)) {
            await this.prisma.storedFile.updateMany({
              where: {
                id: file.id,
                status: StoredFileStatus.PENDING,
                updatedAt: file.updatedAt,
              },
              data: {
                status: StoredFileStatus.FAILED,
              },
            });

            continue;
          }

          this.logger.warn(
            `Could not inspect pending upload ${file.id}.`,
          );

          continue;
        }

        const metadata = head.Metadata ?? {};

        const metadataMatches =
          metadata['file-id'] === file.id &&
          metadata['owner-id'] === file.ownerId &&
          metadata.sha256 === file.checksumSha256 &&
          head.ContentLength === file.sizeBytes;

        if (!metadataMatches) {
          this.logger.warn(
            `Pending upload ${file.id} has mismatched R2 metadata. Manual investigation may be required.`,
          );

          continue;
        }

        const recovered = await this.prisma.storedFile.updateMany({
          where: {
            id: file.id,
            status: StoredFileStatus.PENDING,
            updatedAt: file.updatedAt,
          },
          data: {
            status: StoredFileStatus.AVAILABLE,
            uploadedAt: new Date(),
          },
        });

        if (recovered.count === 1) {
          this.logger.log(
            `Recovered completed upload ${file.id}.`,
          );
        }
      } catch {
        this.logger.warn(
          `Pending upload recovery failed for file ${file.id}.`,
        );
      }
    }
  }

  private isConfirmedMissingObject(error: unknown): boolean {
    const storageError = error as {
      name?: string;
      $metadata?: {
        httpStatusCode?: number;
      };
    };

    return (
      storageError.$metadata?.httpStatusCode === 404 ||
      storageError.name === 'NotFound' ||
      storageError.name === 'NoSuchKey'
    );
  }

  // --------------------------------------------------
  // USER AUTHORIZATION
  // --------------------------------------------------

  private async getActiveUser(
    userId: string,
    userRole: UserRole,
  ) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
      },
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

    if (
      user.role !== userRole ||
      user.status !== AccountStatus.ACTIVE ||
      !user.emailVerified
    ) {
      throw new ForbiddenException(
        'Your account is not authorized to use file storage.',
      );
    }

    return user;
  }

  private async getActiveAdministrator(
    administratorId: string,
  ) {
    return this.getActiveUser(
      administratorId,
      UserRole.ADMIN,
    );
  }

  private validatePurpose(
    userRole: UserRole,
    purpose: StoredFilePurpose,
  ) {
    const allowedPurposes = ROLE_PURPOSES[userRole];

    if (!allowedPurposes?.includes(purpose)) {
      throw new ForbiddenException(
        'Your account role is not authorized to upload files for this purpose.',
      );
    }
  }

  // --------------------------------------------------
  // FILE UPLOAD
  // --------------------------------------------------

  async uploadFile(
    userId: string,
    userRole: UserRole,
    file: Express.Multer.File,
    purpose: StoredFilePurpose,
  ) {
    if (!file) {
      throw new BadRequestException(
        'No file was provided.',
      );
    }

    if (!Object.values(UserRole).includes(userRole)) {
      throw new ForbiddenException(
        'Invalid user role.',
      );
    }

    if (!Object.values(StoredFilePurpose).includes(purpose)) {
      throw new BadRequestException(
        'Invalid file purpose.',
      );
    }

    await this.getActiveUser(userId, userRole);
    this.validatePurpose(userRole, purpose);

    if (
      !Buffer.isBuffer(file.buffer) ||
      file.buffer.length <= 0 ||
      file.buffer.length > MAX_FILE_SIZE
    ) {
      throw new BadRequestException(
        'File must be between 1 byte and 10 MB.',
      );
    }

    if (file.size !== file.buffer.length) {
      throw new BadRequestException(
        'File size validation failed.',
      );
    }

    const detectedType = await fileTypeFromBuffer(file.buffer);

    if (!detectedType) {
      throw new BadRequestException(
        'Unable to identify the uploaded file type.',
      );
    }

    const allowedExtension = ALLOWED_FILE_TYPES.get(
      detectedType.mime,
    );

    if (!allowedExtension) {
      throw new BadRequestException(
        'Only PDF, JPEG, PNG and WEBP files are allowed.',
      );
    }

    const originalName = file.originalname
      .replace(/[/\\]/g, '_')
      .replace(/[^\w.\- ()]/g, '_')
      .slice(0, 255);

    const objectKey =
      `${userId}/${randomUUID()}.${allowedExtension}`;

    const checksumSha256 = createHash('sha256')
      .update(file.buffer)
      .digest('hex');

    const fileRecord = await this.prisma.storedFile.create({
      data: {
        ownerId: userId,
        provider: 'CLOUDFLARE_R2',
        bucket: this.bucket,
        objectKey,
        originalName,
        mimeType: detectedType.mime,
        extension: allowedExtension,
        sizeBytes: file.buffer.length,
        purpose,
        status: StoredFileStatus.PENDING,
        checksumSha256,
      },
    });

    try {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: objectKey,
          Body: file.buffer,
          ContentLength: file.buffer.length,
          ContentType: detectedType.mime,
          Metadata: {
            'file-id': fileRecord.id,
            'owner-id': userId,
            sha256: checksumSha256,
          },
        }),
      );

      const updatedFile = await this.prisma.storedFile.updateMany({
        where: {
          id: fileRecord.id,
          status: StoredFileStatus.PENDING,
        },
        data: {
          status: StoredFileStatus.AVAILABLE,
          uploadedAt: new Date(),
        },
      });

      if (updatedFile.count !== 1) {
        throw new Error(
          'Unable to finalize uploaded file record.',
        );
      }
    } catch {
      let currentStatus: StoredFileStatus | null = null;

      try {
        const currentFile = await this.prisma.storedFile.findUnique({
          where: {
            id: fileRecord.id,
          },
          select: {
            status: true,
          },
        });

        currentStatus = currentFile?.status ?? null;
      } catch {
        this.logger.error(
          `Could not determine the database state of upload ${fileRecord.id}.`,
        );
      }

      if (currentStatus === StoredFileStatus.AVAILABLE) {
        this.logger.warn(
          `Upload ${fileRecord.id} is AVAILABLE, but its confirmation failed. The R2 object was preserved.`,
        );

        throw new ServiceUnavailableException(
          'The file was uploaded, but its confirmation could not be retrieved. Check your uploaded files before retrying.',
        );
      }

      if (currentStatus === StoredFileStatus.PENDING) {
        let cleanupConfirmed = false;

        try {
          await this.s3.send(
            new DeleteObjectCommand({
              Bucket: this.bucket,
              Key: objectKey,
            }),
          );

          cleanupConfirmed = true;
        } catch {
          try {
            await this.s3.send(
              new HeadObjectCommand({
                Bucket: this.bucket,
                Key: objectKey,
              }),
            );
          } catch (headError) {
            cleanupConfirmed =
              this.isConfirmedMissingObject(headError);
          }
        }

        if (cleanupConfirmed) {
          try {
            await this.prisma.storedFile.updateMany({
              where: {
                id: fileRecord.id,
                status: StoredFileStatus.PENDING,
              },
              data: {
                status: StoredFileStatus.FAILED,
              },
            });
          } catch {
            this.logger.error(
              `Could not mark failed upload ${fileRecord.id} as FAILED.`,
            );
          }
        } else {
          this.logger.error(
            `Upload ${fileRecord.id} requires storage reconciliation. Its state remains PENDING.`,
          );
        }
      } else {
        this.logger.error(
          `Upload ${fileRecord.id} has an uncertain database state. Manual reconciliation may be required.`,
        );
      }

      throw new ServiceUnavailableException(
        'File upload could not be completed. Please try again.',
      );
    }

    const savedFile = await this.prisma.storedFile.findUnique({
      where: {
        id: fileRecord.id,
      },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        purpose: true,
        status: true,
        createdAt: true,
      },
    });

    if (!savedFile) {
      throw new InternalServerErrorException(
        'File was uploaded, but its database record could not be retrieved.',
      );
    }

    return {
      message: 'File uploaded successfully.',
      file: savedFile,
    };
  }

  // --------------------------------------------------
  // OWNER FILE DOWNLOAD
  // --------------------------------------------------

  async getDownloadUrl(
    userId: string,
    fileId: string,
    userRole: UserRole,
  ) {
    await this.getActiveUser(userId, userRole);

    const file = await this.prisma.storedFile.findUnique({
      where: {
        id: fileId,
      },
    });

    if (
      !file ||
      file.status !== StoredFileStatus.AVAILABLE
    ) {
      throw new NotFoundException('File not found.');
    }

    if (file.ownerId !== userId) {
      throw new ForbiddenException(
        'You are not allowed to access this file.',
      );
    }

    return this.createDownloadLink(file);
  }

  // --------------------------------------------------
  // PUBLIC FREELANCER AND ORGANIZATION MEDIA
  // --------------------------------------------------

  async getPublicMediaUrl(fileId: string) {
    const file = await this.prisma.storedFile.findUnique({
      where: {
        id: fileId,
      },
      include: {
        profilePhotoFor: {
          select: {
            id: true,
            profileVisibility: true,
            user: {
              select: {
                role: true,
                status: true,
                emailVerified: true,
              },
            },
          },
        },

        profileCoverFor: {
          select: {
            id: true,
            profileVisibility: true,
            user: {
              select: {
                role: true,
                status: true,
                emailVerified: true,
              },
            },
          },
        },

        portfolioCoverFor: {
          select: {
            id: true,
            isPublished: true,
            freelancerProfile: {
              select: {
                profileVisibility: true,
                user: {
                  select: {
                    role: true,
                    status: true,
                    emailVerified: true,
                  },
                },
              },
            },
          },
        },

        portfolioMedia: {
          select: {
            portfolioItem: {
              select: {
                isPublished: true,
                freelancerProfile: {
                  select: {
                    profileVisibility: true,
                    user: {
                      select: {
                        role: true,
                        status: true,
                        emailVerified: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },

        organizationPortfolioMedia: {
          select: {
            portfolioItem: {
              select: {
                status: true,
                organization: {
                  select: {
                    isPublic: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !file ||
      file.status !== StoredFileStatus.AVAILABLE
    ) {
      throw new NotFoundException('Public media not found.');
    }

    if (!ALLOWED_PUBLIC_IMAGE_TYPES.has(file.mimeType)) {
      throw new ForbiddenException(
        'Only supported image files can be displayed publicly.',
      );
    }

    const isPublicFreelancer = (
      profile: {
        profileVisibility: boolean;
        user: {
          role: UserRole;
          status: AccountStatus;
          emailVerified: boolean;
        };
      },
    ) =>
      profile.profileVisibility &&
      profile.user.role === UserRole.FREELANCER &&
      profile.user.status === AccountStatus.ACTIVE &&
      profile.user.emailVerified;

    const attachedToPublicProfile =
      (
        file.profilePhotoFor !== null &&
        isPublicFreelancer(file.profilePhotoFor)
      ) ||
      (
        file.profileCoverFor !== null &&
        isPublicFreelancer(file.profileCoverFor)
      );

    const attachedToPublishedPortfolio =
      (
        file.portfolioCoverFor !== null &&
        file.portfolioCoverFor.isPublished &&
        isPublicFreelancer(
          file.portfolioCoverFor.freelancerProfile,
        )
      ) ||
      file.portfolioMedia.some(
        (media) =>
          media.portfolioItem.isPublished &&
          isPublicFreelancer(
            media.portfolioItem.freelancerProfile,
          ),
      );

    const attachedToPublishedOrganizationPortfolio =
      file.organizationPortfolioMedia.some(
        (media) =>
          media.portfolioItem.status === 'PUBLISHED' &&
          media.portfolioItem.organization.isPublic,
      );

    if (
      !attachedToPublicProfile &&
      !attachedToPublishedPortfolio &&
      !attachedToPublishedOrganizationPortfolio
    ) {
      throw new NotFoundException(
        'This media is not attached to a public profile or published portfolio.',
      );
    }

    const attachedToProfile =
      file.profilePhotoFor !== null ||
      file.profileCoverFor !== null;

    let allowedPurpose = false;

    if (attachedToProfile) {
      allowedPurpose =
        file.purpose === StoredFilePurpose.PROFILE_PHOTO;
    } else if (attachedToPublishedOrganizationPortfolio) {
      allowedPurpose =
        file.purpose ===
        StoredFilePurpose.ORGANIZATION_PORTFOLIO_MEDIA;
    } else {
      allowedPurpose =
        file.purpose === StoredFilePurpose.PORTFOLIO_MEDIA;
    }

    if (!allowedPurpose) {
      throw new ForbiddenException(
        'The file purpose is not valid for public media.',
      );
    }

    return this.createInlineMediaLink(file);
  }

  // --------------------------------------------------
  // ADMIN VERIFICATION EVIDENCE DOWNLOAD
  // --------------------------------------------------

  async getVerificationEvidenceDownloadUrl(
    administratorId: string,
    verificationId: string,
    fileId: string,
  ) {
    await this.getActiveAdministrator(administratorId);

    const evidence =
      await this.prisma.freelancerVerificationEvidence.findFirst({
        where: {
          verificationId,
          fileId,
        },
        select: {
          id: true,
          verification: {
            select: {
              id: true,
              status: true,
              freelancerProfile: {
                select: {
                  userId: true,
                },
              },
            },
          },
          file: {
            select: {
              id: true,
              ownerId: true,
              bucket: true,
              objectKey: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
              purpose: true,
              status: true,
            },
          },
        },
      });

    if (!evidence) {
      throw new NotFoundException(
        'Verification evidence was not found.',
      );
    }

    const file = evidence.file;

    if (
      file.ownerId !==
      evidence.verification.freelancerProfile.userId
    ) {
      this.logger.error(
        `Evidence ownership mismatch for verification ${verificationId}.`,
      );

      throw new ForbiddenException(
        'The evidence file ownership could not be verified.',
      );
    }

    if (
      file.purpose !== StoredFilePurpose.VERIFICATION_EVIDENCE
    ) {
      throw new ForbiddenException(
        'This file is not registered as verification evidence.',
      );
    }

    if (file.status !== StoredFileStatus.AVAILABLE) {
      throw new NotFoundException(
        'The evidence file is not currently available.',
      );
    }

    return this.createDownloadLink(file);
  }
  async getDisputeEvidenceDownloadUrl(fileId: string) {
    const file = await this.prisma.storedFile.findUnique({
      where: {
        id: fileId,
      },
    });

    if (
      !file ||
      file.purpose !== StoredFilePurpose.DISPUTE_EVIDENCE ||
      file.status !== StoredFileStatus.AVAILABLE
    ) {
      throw new NotFoundException(
        'Dispute evidence file is not available.',
      );
    }

    return this.createDownloadLink(file);
  }

async getProjectDeliverySubmissionFileDownloadUrl(
  requesterId: string,
  role: UserRole,
  submissionId: string,
  fileId: string,
) {
  const file = await this.prisma.storedFile.findFirst({
    where: {
      id: fileId,
      purpose: StoredFilePurpose.PROJECT_ATTACHMENT,
      status: StoredFileStatus.AVAILABLE,
      projectDeliverySubmissionFile: {
        submissionId,
      },
    },
    include: {
      projectDeliverySubmissionFile: {
        include: {
          submission: {
            include: {
              delivery: {
                include: {
                  agreement: {
                    select: {
                      freelancerId: true,
                      organizationId: true,
                      individualClientId: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!file || !file.projectDeliverySubmissionFile) {
    throw new NotFoundException(
      'Project delivery attachment is not available.',
    );
  }

  const agreement =
    file.projectDeliverySubmissionFile.submission.delivery.agreement;

  if (role === UserRole.FREELANCER) {
    if (agreement.freelancerId !== requesterId) {
      throw new ForbiddenException(
        'You cannot access this project attachment.',
      );
    }
  } else if (role === UserRole.COMPANY) {
    const organizationId = agreement.organizationId;

    if (!organizationId) {
      throw new ForbiddenException(
        'This project does not belong to an organization.',
      );
    }

    const membership = await this.prisma.organizationMember.findFirst({
      where: {
        userId: requesterId,
        organizationId,
        status: OrganizationMemberStatus.ACTIVE,
        role: {
          in: [
            OrganizationMemberRole.OWNER,
            OrganizationMemberRole.ADMIN,
            OrganizationMemberRole.MANAGER,
          ],
        },
      },
      select: { id: true },
    });

    if (!membership) {
      throw new ForbiddenException(
        'You cannot access this project attachment.',
      );
    }
  } else if (role === UserRole.INDIVIDUAL_CLIENT) {
    if (agreement.individualClientId !== requesterId) {
      throw new ForbiddenException(
        'You cannot access this project attachment.',
      );
    }
  } else {
    throw new ForbiddenException(
      'You cannot access this project attachment.',
    );
  }
  return this.createDownloadLink(file);
}

  // --------------------------------------------------
  // SIGNED DOWNLOAD LINK
  // --------------------------------------------------

  private async createDownloadLink(file: {
    id: string;
    bucket: string;
    objectKey: string;
    originalName: string;
    mimeType: string;
  }) {
    try {
      const command = new GetObjectCommand({
        Bucket: file.bucket,
        Key: file.objectKey,
        ResponseContentType: file.mimeType,
        ResponseContentDisposition: 'attachment',
      });

      const downloadUrl = await getSignedUrl(
        this.s3,
        command,
        {
          expiresIn: SIGNED_URL_EXPIRY_SECONDS,
        },
      );

      return {
        fileId: file.id,
        originalName: file.originalName,
        downloadUrl,
        expiresIn: SIGNED_URL_EXPIRY_SECONDS,
      };
    } catch {
      throw new InternalServerErrorException(
        'Unable to generate download link.',
      );
    }
  }

  // --------------------------------------------------
  // SIGNED INLINE MEDIA LINK
  // --------------------------------------------------

  private async createInlineMediaLink(file: {
    id: string;
    bucket: string;
    objectKey: string;
    originalName: string;
    mimeType: string;
  }) {
    try {
      const command = new GetObjectCommand({
        Bucket: file.bucket,
        Key: file.objectKey,
        ResponseContentType: file.mimeType,
        ResponseContentDisposition: 'inline',
        ResponseCacheControl: 'private, max-age=60',
      });

      const mediaUrl = await getSignedUrl(
        this.s3,
        command,
        {
          expiresIn: SIGNED_URL_EXPIRY_SECONDS,
        },
      );

      return {
        fileId: file.id,
        originalName: file.originalName,
        mimeType: file.mimeType,
        mediaUrl,
        expiresIn: SIGNED_URL_EXPIRY_SECONDS,
      };
    } catch {
      throw new InternalServerErrorException(
        'Unable to generate public media link.',
      );
    }
  }

  // --------------------------------------------------
  // LIST MY FILES
  // --------------------------------------------------

  async getMyFiles(
    userId: string,
    userRole: UserRole,
  ) {
    await this.getActiveUser(userId, userRole);

    return this.prisma.storedFile.findMany({
      where: {
        ownerId: userId,
        status: {
          notIn: [
            StoredFileStatus.DELETED,
            StoredFileStatus.DELETING,
          ],
        },
      },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        purpose: true,
        status: true,
        uploadedAt: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // --------------------------------------------------
  // FILE DELETION
  // --------------------------------------------------

  async deleteFile(
    userId: string,
    fileId: string,
    userRole: UserRole,
  ) {
    await this.getActiveUser(userId, userRole);

    const file = await this.prisma.storedFile.findUnique({
      where: {
        id: fileId,
      },
      include: {
        verificationEvidence: {
          include: {
            verification: {
              select: {
                status: true,
              },
            },
          },
        },

        profilePhotoFor: {
          select: {
            id: true,
          },
        },

        profileCoverFor: {
          select: {
            id: true,
          },
        },

        portfolioCoverFor: {
          select: {
            id: true,
          },
        },

        portfolioMedia: {
          select: {
            id: true,
          },
        },

                organizationPortfolioMedia: {
          select: {
            id: true,
          },
        },

        paymentDisputeEvidence: {
          select: {
            id: true,
          },
        },
      },
    });
    if (
      !file ||
      file.status === StoredFileStatus.DELETED ||
      file.status === StoredFileStatus.DELETING
    ) {
      throw new NotFoundException('File not found.');
    }

    if (file.ownerId !== userId) {
      throw new ForbiddenException(
        'You are not allowed to delete this file.',
      );
    }

      const isProtectedEvidence =
      file.verificationEvidence.some((evidence) =>
        PROTECTED_VERIFICATION_STATUSES.includes(
          evidence.verification.status,
        ),
      );

    if (isProtectedEvidence) {
      throw new ForbiddenException(
        'This file is attached to an active or approved verification and cannot be deleted.',
      );
    }

    if (file.paymentDisputeEvidence !== null) {
      throw new ForbiddenException(
        'This file is attached to payment dispute evidence and cannot be deleted.',
      );
    }
      file.verificationEvidence.some((evidence) =>
        PROTECTED_VERIFICATION_STATUSES.includes(
          evidence.verification.status,
        ),
      );

    if (isProtectedEvidence) {
      throw new ForbiddenException(
        'This file is attached to an active or approved verification and cannot be deleted.',
      );
    }

    const isAttachedToMedia =
      file.profilePhotoFor !== null ||
      file.profileCoverFor !== null ||
      file.portfolioCoverFor !== null ||
      file.portfolioMedia.length > 0 ||
      file.organizationPortfolioMedia.length > 0;

    if (isAttachedToMedia) {
      throw new ForbiddenException(
        'This file is currently attached to a profile or portfolio. Remove the media association before deleting the file.',
      );
    }

    if (
      file.status === StoredFileStatus.QUARANTINED ||
      file.status === StoredFileStatus.PENDING
    ) {
      throw new ForbiddenException(
        'This file cannot be deleted through this endpoint while pending or quarantined.',
      );
    }

    if (file.status !== StoredFileStatus.AVAILABLE) {
      throw new BadRequestException(
        'This file cannot be deleted in its current state.',
      );
    }

    const claim = await this.prisma.storedFile.updateMany({
      where: {
        id: file.id,
        ownerId: userId,
        status: StoredFileStatus.AVAILABLE,
        verificationEvidence: {
          none: {
            verification: {
              status: {
                in: PROTECTED_VERIFICATION_STATUSES,
              },
            },
          },
        },
        profilePhotoFor: {
          is: null,
        },
        profileCoverFor: {
          is: null,
        },
        portfolioCoverFor: {
          is: null,
        },
        portfolioMedia: {
          none: {},
        },
                organizationPortfolioMedia: {
          none: {},
        },
        paymentDisputeEvidence: {
          is: null,
        },
      },
      data: {
        status: StoredFileStatus.DELETING,
      },
    });

    if (claim.count !== 1) {
      throw new ForbiddenException(
        'The file is protected, attached to another resource, or is already being processed.',
      );
    }

    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: file.bucket,
          Key: file.objectKey,
        }),
      );
    } catch {
      let objectExists = false;

      try {
        await this.s3.send(
          new HeadObjectCommand({
            Bucket: file.bucket,
            Key: file.objectKey,
          }),
        );

        objectExists = true;
      } catch (headError) {
        if (!this.isConfirmedMissingObject(headError)) {
          throw new ServiceUnavailableException(
            'File deletion status is uncertain. Reconciliation will retry the operation.',
          );
        }
      }

      if (objectExists) {
        await this.prisma.storedFile.updateMany({
          where: {
            id: file.id,
            status: StoredFileStatus.DELETING,
          },
          data: {
            status: StoredFileStatus.AVAILABLE,
          },
        });

        throw new ServiceUnavailableException(
          'File deletion failed. Please try again.',
        );
      }
    }

    try {
      const finalized = await this.prisma.storedFile.updateMany({
        where: {
          id: file.id,
          status: StoredFileStatus.DELETING,
        },
        data: {
          status: StoredFileStatus.DELETED,
          deletedAt: new Date(),
        },
      });

      if (finalized.count !== 1) {
        throw new Error(
          'Unable to finalize the stored file deletion.',
        );
      }

      return {
        message: 'File deleted successfully.',
        fileId: file.id,
      };
    } catch {
      throw new ServiceUnavailableException(
        'The file was removed from storage, but its database status could not be finalized. Reconciliation is required.',
      );
    }
  }
}
