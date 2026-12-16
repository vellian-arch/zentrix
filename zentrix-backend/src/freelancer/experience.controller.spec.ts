import { beforeEach, describe, expect, it } from 'vitest';
import { ExperienceController } from './experience.controller.js';

describe('ExperienceController', () => {
  let controller: ExperienceController;

  beforeEach(() => {
    controller = new ExperienceController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
