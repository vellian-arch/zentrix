
import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

import { CreateSkillDto } from './dto/create-skill.dto.js';
import { UpdateSkillDto } from './dto/update-skill.dto.js';

import { UserRole } from '../../generated/prisma/client.js';

@Injectable()
export class SkillsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private async getFreelancerProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        status: true,
        emailVerified: true,
        freelancerProfile: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    if (user.role !== UserRole.FREELANCER) {
      throw new ForbiddenException(
        'Only freelancer accounts can manage skills.',
      );
    }

    if (user.status !== 'ACTIVE' || !user.emailVerified) {
      throw new ForbiddenException(
        'Your account must be active and email-verified to manage skills.',
      );
    }

    if (!user.freelancerProfile) {
      throw new NotFoundException(
        'Freelancer profile not found. Create your profile first.',
      );
    }

    return user.freelancerProfile;
  }

  async createSkill(
    userId: string,
    dto: CreateSkillDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const name = dto.name.trim();

    if (name.length < 2) {
      throw new BadRequestException(
        'Skill name must contain at least 2 characters.',
      );
    }

    try {
      return await this.prisma.freelancerSkill.create({
        data: {
          freelancerProfileId: profile.id,
          name,
          proficiency: dto.proficiency,
          yearsOfExperience: dto.yearsOfExperience,
        },
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This skill has already been added to your profile.',
        );
      }

      throw error;
    }
  }

  async getMySkills(userId: string) {
    const profile = await this.getFreelancerProfile(userId);

    return this.prisma.freelancerSkill.findMany({
      where: {
        freelancerProfileId: profile.id,
      },
      orderBy: [
        { name: 'asc' },
        { createdAt: 'asc' },
      ],
    });
  }

  async getSkill(
    userId: string,
    skillId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const skill = await this.prisma.freelancerSkill.findFirst({
      where: {
        id: skillId,
        freelancerProfileId: profile.id,
      },
    });

    if (!skill) {
      throw new NotFoundException('Skill not found.');
    }

    return skill;
  }

  async updateSkill(
    userId: string,
    skillId: string,
    dto: UpdateSkillDto,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const existingSkill =
      await this.prisma.freelancerSkill.findFirst({
        where: {
          id: skillId,
          freelancerProfileId: profile.id,
        },
      });

    if (!existingSkill) {
      throw new NotFoundException('Skill not found.');
    }

    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'At least one skill field must be provided.',
      );
    }

    const data: {
      name?: string;
      proficiency?: UpdateSkillDto['proficiency'];
      yearsOfExperience?: number | null;
    } = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();

      if (name.length < 2) {
        throw new BadRequestException(
          'Skill name must contain at least 2 characters.',
        );
      }

      data.name = name;
    }

    if (dto.proficiency !== undefined) {
      data.proficiency = dto.proficiency;
    }

    if (dto.yearsOfExperience !== undefined) {
      data.yearsOfExperience = dto.yearsOfExperience;
    }

    try {
      return await this.prisma.freelancerSkill.update({
        where: { id: skillId },
        data,
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Another skill with this name already exists in your profile.',
        );
      }

      throw error;
    }
  }

  async deleteSkill(
    userId: string,
    skillId: string,
  ) {
    const profile = await this.getFreelancerProfile(userId);

    const result = await this.prisma.freelancerSkill.deleteMany({
      where: {
        id: skillId,
        freelancerProfileId: profile.id,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException('Skill not found.');
    }

    return {
      message: 'Skill deleted successfully.',
    };
  }
}
