import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { VendorService } from './vendor.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '@localbite/shared-types';
import {
  CreateVendorDraft,
  UpdateVendorDraft,
} from '@localbite/shared-validation';

@Controller('v1/vendor-onboarding')
@UseGuards(FirebaseAuthGuard)
export class VendorOnboardingController {
  constructor(private readonly vendorService: VendorService) {}

  @Post('draft')
  async createDraft(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateVendorDraft,
  ) {
    return this.vendorService.createDraft(user, body);
  }

  @Get('draft')
  async getDraft(@CurrentUser() user: AuthenticatedUser) {
    return this.vendorService.getVendorProfile(user);
  }

  @Get(':vendorId')
  async getVendorById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vendorId') vendorId: string,
  ) {
    return this.vendorService.getVendorProfile(user, vendorId);
  }

  @Patch(':vendorId')
  async updateDraft(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vendorId') vendorId: string,
    @Body() body: UpdateVendorDraft,
  ) {
    return this.vendorService.updateDraft(user, vendorId, body);
  }

  @Post(':vendorId/submit')
  async submitOnboarding(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vendorId') vendorId: string,
  ) {
    return this.vendorService.submitOnboarding(user, vendorId);
  }

  @Post(':vendorId/terms')
  async acceptTerms(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vendorId') vendorId: string,
    @Body('plan_id') planId: string,
  ) {
    return this.vendorService.acceptCommercialTerms(user, vendorId, planId);
  }

  @Post(':vendorId/compliance-docs')
  async uploadComplianceDoc(
    @CurrentUser() user: AuthenticatedUser,
    @Param('vendorId') vendorId: string,
    @Body() body: {
      documentType: string;
      encryptedObjectKey: string;
      issuingAuthority?: string;
      registrationNoEncrypted?: string;
      validFrom?: string;
      validTo?: string;
      metadataJson?: Record<string, unknown>;
    },
  ) {
    return this.vendorService.uploadComplianceDoc(user, vendorId, body);
  }
}
