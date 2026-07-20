import { Module } from "@nestjs/common";

import { AuthModule } from "../platform/auth/auth.module";

import { ApplicationsController } from "./applications.controller";
import { ApplicationsService } from "./applications.service";

// The logged-in interview/application tracker (/applications). AuthModule
// provides the JwtAuthGuard; DatabaseModule is @Global so DRIZZLE is injectable
// without importing it here.
@Module({
  imports: [AuthModule],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}
