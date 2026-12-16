import { beforeEach, describe, expect, it } from 'vitest';
import { WorkPreferencesService } from './work-preferences.service.js';

describe('WorkPreferencesService', () => {
  let service: WorkPreferencesService;

  beforeEach(() => {
    service = new WorkPreferencesService({} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
