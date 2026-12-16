import { beforeEach, describe, expect, it } from 'vitest';
import { ExperienceService } from './experience.service.js';

describe('ExperienceService', () => {
  let service: ExperienceService;

  beforeEach(() => {
    service = new ExperienceService({} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
