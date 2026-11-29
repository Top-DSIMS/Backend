import { Global, Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module';
import { AbacGuard } from './abac.guard';
import { PolicyEngineService } from './engine';

/**
 * Global ABAC module.
 * Provides PolicyEngineService and AbacGuard to the entire application
 * without needing to import AbacModule in every feature module.
 */
@Global()
@Module({
  imports: [PrismaModule],
  providers: [PolicyEngineService, AbacGuard],
  exports: [PolicyEngineService, AbacGuard],
})
export class AbacModule {}
