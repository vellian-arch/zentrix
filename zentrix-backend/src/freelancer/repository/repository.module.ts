
import { Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module.js';

import { RepositoryController } from './repository.controller.js';
import { RepositoryDiscoveryController } from './repository-discovery.controller.js';
import { PublicRepositoryController } from './public-repository.controller.js';
import { RepositoryStarController } from './repository-star.controller.js';

import { RepositoryService } from './repository.service.js';
import { RepositoryDiscoveryService } from './repository-discovery.service.js';
import { PublicRepositoryService } from './public-repository.service.js';
import { RepositoryStarService } from './repository-star.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [
    RepositoryController,
    RepositoryDiscoveryController,
    RepositoryStarController,
    PublicRepositoryController,
  ],
  providers: [
    RepositoryService,
    RepositoryDiscoveryService,
    PublicRepositoryService,
    RepositoryStarService,
  ],
  exports: [
    RepositoryService,
    RepositoryDiscoveryService,
    PublicRepositoryService,
    RepositoryStarService,
  ],
})
export class RepositoryModule {}
