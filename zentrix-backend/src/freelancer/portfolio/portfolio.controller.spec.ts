import { beforeEach, describe, expect, it } from 'vitest';
import { PortfolioController } from './portfolio.controller.js';

describe('PortfolioController', () => {
  let controller: PortfolioController;

  beforeEach(() => {
    controller = new PortfolioController({} as any);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
