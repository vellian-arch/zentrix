import { beforeEach, describe, expect, it } from 'vitest';
import { ProfileCompletenessController } from './profile-completeness.controller.js';

describe('ProfileCompletenessController', () => {
  let controller: ProfileCompletenessController;

  beforeEach(() => {
    controller = new ProfileCompletenessController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
