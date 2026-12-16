import { beforeEach, describe, expect, it } from 'vitest';
import { CertificationsService } from './certifications.service.js';

describe('CertificationsService', () => {
  let service: CertificationsService;

  beforeEach(() => {
    service = new CertificationsService({} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
