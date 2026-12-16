import { beforeEach, describe, expect, it } from 'vitest';
import { VerificationController } from './verification.controller.js';

describe('VerificationController', () => {
  let controller: VerificationController;

  beforeEach(() => {
    controller = new VerificationController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
