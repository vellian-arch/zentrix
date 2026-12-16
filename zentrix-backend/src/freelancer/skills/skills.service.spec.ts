import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SkillsService } from './skills.service.js';

describe('SkillsService', () => {
  let service: SkillsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: vi.fn(),
      },
      freelancerProfile: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      freelancerSkill: {
        findMany: vi.fn(),
        create: vi.fn(),
        createMany: vi.fn(),
        delete: vi.fn(),
        deleteMany: vi.fn(),
        update: vi.fn(),
      },
    };

    service = new SkillsService(prisma);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
