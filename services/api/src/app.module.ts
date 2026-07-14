import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { SupabaseAuthGuard, supabaseJwtVerifierToken } from "./auth/supabase-auth.guard.js";
import { SupabaseJwtVerifier } from "./auth/supabase-jwt.verifier.js";
import { AuthConfirmationController } from "./auth-confirmation.controller.js";
import { loadConfig } from "./config.js";
import { DatabaseService } from "./database/database.service.js";
import { DogController } from "./dogs/dog.controller.js";
import { DogService } from "./dogs/dog.service.js";
import { HealthController } from "./health.controller.js";
import { OwnerController } from "./owners/owner.controller.js";
import { OwnerService } from "./owners/owner.service.js";
import { PackController } from "./packs/pack.controller.js";
import { PackService } from "./packs/pack.service.js";

@Module({
  controllers: [HealthController, AuthConfirmationController, OwnerController, DogController, PackController],
  providers: [
    DatabaseService,
    DogService,
    OwnerService,
    PackService,
    {
      provide: supabaseJwtVerifierToken,
      useFactory: async (): Promise<SupabaseJwtVerifier> => {
        const config = loadConfig(process.env);
        const verifier = new SupabaseJwtVerifier(config.supabaseUrl, config.supabaseJwtAudience);
        await verifier.warm();
        return verifier;
      },
    },
    {
      provide: APP_GUARD,
      useClass: SupabaseAuthGuard,
    },
  ],
})
export class AppModule {}