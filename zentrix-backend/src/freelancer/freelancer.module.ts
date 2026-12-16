
import { Module } from '@nestjs/common';

import { FreelancerController } from './freelancer.controller.js';
import { FreelancerService } from './freelancer.service.js';

import { PublicFreelancerController } from './public-freelancer.controller.js';
import { PublicFreelancerService } from './public-freelancer.service.js';

import { SkillsModule } from './skills/skills.module.js';
import { PortfolioModule } from './portfolio/portfolio.module.js';
import { VerificationModule } from './verification/verification.module.js';

import { EmploymentModule } from './employment/employment.module.js';
import { EducationModule } from './education/education.module.js';
import { CertificationsModule } from './certifications/certifications.module.js';
import { WorkPreferencesModule } from './work-preferences/work-preferences.module.js';
import { ExperienceModule } from './experience/experience.module.js';
import { DesModule } from './des/des.module.js';
import { ProfileCompletenessModule } from './profile-completeness/profile-completeness.module.js';
import { RepositoryModule } from './repository/repository.module.js';
import { StorageModule } from '../storage/storage.module.js';

@Module({
  controllers: [
    FreelancerController,
    PublicFreelancerController,
  ],

  providers: [
    FreelancerService,
    PublicFreelancerService,
  ],

  imports: [
    SkillsModule,
    PortfolioModule,
    RepositoryModule,
    VerificationModule,

    EmploymentModule,
    EducationModule,
    CertificationsModule,
    WorkPreferencesModule,
    ExperienceModule,
    DesModule,
    ProfileCompletenessModule,

    StorageModule,
  ],
})
export class FreelancerModule {}
