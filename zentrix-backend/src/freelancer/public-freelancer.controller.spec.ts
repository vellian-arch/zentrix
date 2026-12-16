import { beforeEach, describe, expect, it } from 'vitest';
import { PublicFreelancerController } from './public-freelancer.controller.js';

describe('PublicFreelancerController', () => {
  let controller: PublicFreelancerController;

  beforeEach(() => {
    controller = new PublicFreelancerController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
