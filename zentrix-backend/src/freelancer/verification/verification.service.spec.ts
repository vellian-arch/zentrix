import { beforeEach, describe, expect, it } from 'vitest';
import { VerificationService } from './verification.service.js';

describe('VerificationService', () => {
  let service: VerificationService;

  beforeEach(() => {
    service = new VerificationService({} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
