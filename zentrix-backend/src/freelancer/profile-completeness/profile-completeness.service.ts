import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';
import { UserRole } from '../../generated/prisma/client.js';

@Injectable()
export class ProfileCompletenessService {
  constructor(private readonly prisma: PrismaService) {}

  async getCompleteness(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        status: true,
        emailVerified: true,
        freelancerProfile: {
          include: {
            skills: true,
            portfolioItems: {
              where: { isPublished: true },
            },
            employmentHistory: true,
            educationHistory: true,
            certifications: true,
            workPreference: true,
            experienceRecords: true,
          },
        },
      },
    });

    if (!user || user.role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only freelancer accounts can access profile completeness.',
      );
    }

    if (user.status !== 'ACTIVE' || !user.emailVerified) {
      throw new ForbiddenException(
        'Your account must be active and email verified.',
      );
    }

    const profile = user.freelancerProfile;

    if (!profile) {
      throw new NotFoundException(
        'Create your freelancer profile before checking completeness.',
      );
    }

    const sections = [
      {
        key: 'professionalIdentity',
        label: 'Professional identity',
        weight: 15,
        complete: Boolean(
          profile.headline?.trim() &&
            profile.professionalTitle?.trim() &&
            profile.bio?.trim(),
        ),
        recommendation:
          'Add your professional headline, title, and biography.',
      },
      {
        key: 'location',
        label: 'Location and timezone',
        weight: 10,
        complete: Boolean(
          profile.country?.trim() &&
            profile.city?.trim() &&
            profile.timezone?.trim(),
        ),
        recommendation: 'Add your country, city, and timezone.',
      },
      {
        key: 'profilePhoto',
        label: 'Profile photo',
        weight: 5,
        complete: Boolean(profile.profilePhotoUrl?.trim()),
        recommendation: 'Upload a professional profile photo.',
      },
      {
        key: 'professionalLinks',
        label: 'Professional links',
        weight: 5,
        complete: Boolean(
          profile.website?.trim() ||
            profile.linkedInUrl?.trim() ||
            profile.githubUrl?.trim(),
        ),
        recommendation:
          'Add at least one professional website or social profile link.',
      },
      {
        key: 'skills',
        label: 'Skills',
        weight: 15,
        complete: profile.skills.length >= 3,
        recommendation:
          'Add at least three skills that represent your expertise.',
      },
      {
        key: 'portfolio',
        label: 'Portfolio',
        weight: 15,
        complete: profile.portfolioItems.length >= 2,
        recommendation:
          'Publish at least two portfolio projects with meaningful descriptions.',
      },
      {
        key: 'workPreferences',
        label: 'Work preferences',
        weight: 10,
        complete: Boolean(
          profile.workPreference &&
            profile.workPreference.engagementTypes.length > 0 &&
            profile.workPreference.workArrangements.length > 0,
        ),
        recommendation:
          'Set your preferred engagement types and work arrangements.',
      },
      {
        key: 'employment',
        label: 'Employment history',
        weight: 10,
        complete: profile.employmentHistory.length > 0,
        recommendation: 'Add at least one employment record.',
      },
      {
        key: 'educationAndCertifications',
        label: 'Education and certifications',
        weight: 5,
        complete:
          profile.educationHistory.length > 0 ||
          profile.certifications.length > 0,
        recommendation:
          'Add your educational qualifications or professional certifications.',
      },
      {
        key: 'experience',
        label: 'Project experience',
        weight: 10,
        complete: profile.experienceRecords.length > 0,
        recommendation:
          'Add at least one project experience record.',
      },
    ];

    const earnedPoints = sections
      .filter((section) => section.complete)
      .reduce((total, section) => total + section.weight, 0);

    const missingSections = sections
      .filter((section) => !section.complete)
      .map((section) => ({
        key: section.key,
        label: section.label,
        weight: section.weight,
        recommendation: section.recommendation,
      }));

    return {
      completeness: earnedPoints,
      maximumScore: 100,
      completedSections: sections
        .filter((section) => section.complete)
        .map((section) => ({
          key: section.key,
          label: section.label,
          weight: section.weight,
        })),
      missingSections,
      sections: sections.map((section) => ({
        key: section.key,
        label: section.label,
        weight: section.weight,
        complete: section.complete,
      })),
      message:
        earnedPoints === 100
          ? 'Your freelancer profile is complete.'
          : 'Complete the recommended sections to improve your profile.',
    };
  }
}