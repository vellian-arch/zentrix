import { beforeEach, describe, expect, it } from 'vitest';
import { ProfileCompletenessService } from './profile-completeness.service.js';

describe('ProfileCompletenessService', () => {
  let service: ProfileCompletenessService;

  beforeEach(() => {
    service = new ProfileCompletenessService({} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
