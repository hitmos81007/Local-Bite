import { Module, Global } from '@nestjs/common';
import { FirebaseAdminService } from './firebase-admin.service';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';
import { FirebaseAuthGuard } from './guards/firebase-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { VendorMemberGuard } from './guards/vendor-member.guard';
import { RiderApprovedGuard } from './guards/rider-approved.guard';
import { AuthController } from './controllers/auth.controller';
import { UsersController } from './controllers/users.controller';
import { RiderAuthController } from './controllers/rider-auth.controller';
import { OpsAuthController } from './controllers/ops-auth.controller';
import { DatabaseModule } from '../database/database.module';

@Global()
@Module({
  imports: [DatabaseModule],
  controllers: [AuthController, UsersController, RiderAuthController, OpsAuthController],
  providers: [
    FirebaseAdminService,
    AuditService,
    AuthService,
    FirebaseAuthGuard,
    RolesGuard,
    VendorMemberGuard,
    RiderApprovedGuard,
  ],
  exports: [
    FirebaseAdminService,
    AuditService,
    AuthService,
    FirebaseAuthGuard,
    RolesGuard,
    VendorMemberGuard,
    RiderApprovedGuard,
  ],
})
export class AuthModule {}
