import { beforeEach, describe, expect, it } from 'vitest';
import { EducationController } from './education.controller.js';

describe('EducationController', () => {
  let controller: EducationController;

  beforeEach(() => {
    controller = new EducationController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
