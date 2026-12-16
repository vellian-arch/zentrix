import { beforeEach, describe, expect, it } from 'vitest';
import { EmploymentService } from './employment.service.js';

describe('EmploymentService', () => {
  let service: EmploymentService;

  beforeEach(() => {
    service = new EmploymentService({} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
