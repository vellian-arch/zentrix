
import { Test, TestingModule } from '@nestjs/testing';

import { DesController } from './des.controller.js';
import { DesService } from './des.service.js';

describe('DesController', () => {
  let controller: DesController;

  const desServiceMock = {
    calculateScore: vi.fn(),
    getLatestScore: vi.fn(),
    getScoreHistory: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule =
      await Test.createTestingModule({
        controllers: [DesController],
        providers: [
          {
            provide: DesService,
            useValue: desServiceMock,
          },
        ],
      }).compile();

    controller = module.get<DesController>(
      DesController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
