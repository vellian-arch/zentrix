import { beforeEach, describe, expect, it } from 'vitest';
import { CertificationsController } from './certifications.controller.js';

describe('CertificationsController', () => {
  let controller: CertificationsController;

  beforeEach(() => {
    controller = new CertificationsController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
