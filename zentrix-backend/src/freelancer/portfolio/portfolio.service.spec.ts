import { beforeEach, describe, expect, it } from 'vitest';
import { PortfolioService } from './portfolio.service.js';

describe('PortfolioService', () => {
  let service: PortfolioService;

  beforeEach(() => {
    service = new PortfolioService({} as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
