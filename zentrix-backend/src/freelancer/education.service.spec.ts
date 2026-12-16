import { beforeEach, describe, expect, it } from 'vitest';
import { EducationService } from './education.service.js';

describe('EducationService', () => {
  let service: EducationService;

  beforeEach(() => {
    service = new EducationService({} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
