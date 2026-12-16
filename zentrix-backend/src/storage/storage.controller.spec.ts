import { beforeEach, describe, expect, it } from 'vitest';
import { StorageController } from './storage.controller.js';

describe('StorageController', () => {
  let controller: StorageController;

  beforeEach(() => {
    controller = new StorageController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
