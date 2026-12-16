import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SkillsController } from './skills.controller.js';

describe('SkillsController', () => {
  let controller: SkillsController;

  beforeEach(() => {
    const skillsService = {
      create: vi.fn(),
      findAll: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    };

    controller = new SkillsController(skillsService as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
