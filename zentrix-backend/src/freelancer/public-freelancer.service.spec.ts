import { beforeEach, describe, expect, it } from 'vitest';
import { PublicFreelancerService } from './public-freelancer.service.js';

describe('PublicFreelancerService', () => {
  let service: PublicFreelancerService;

  beforeEach(() => {
    service = new PublicFreelancerService({} as any, {} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
