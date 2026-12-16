import { beforeEach, describe, expect, it } from 'vitest';
import { WorkPreferencesController } from './work-preferences.controller.js';

describe('WorkPreferencesController', () => {
  let controller: WorkPreferencesController;

  beforeEach(() => {
    controller = new WorkPreferencesController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
