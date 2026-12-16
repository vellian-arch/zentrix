import { beforeEach, describe, expect, it } from 'vitest';
import { EmploymentController } from './employment.controller.js';

describe('EmploymentController', () => {
  let controller: EmploymentController;

  beforeEach(() => {
    controller = new EmploymentController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
