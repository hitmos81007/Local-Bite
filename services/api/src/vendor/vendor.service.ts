import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import {
  AuthenticatedUser,
  canAccessVendor,
  VendorOnboardingStatus,
  canTransitionVendorOnboarding,
} from '@localbite/shared-types';
import {
  CreateVendorDraft,
  CreateVendorDraftSchema,
  UpdateVendorDraft,
  UpdateVendorDraftSchema,
  SubmitVendorOnboardingSchema,
  ReviewVendorApplication,
  ReviewVendorApplicationSchema,
  CreateOutlet,
  CreateOutletSchema,
  UpdateOutlet,
  UpdateOutletSchema,
} from '@localbite/shared-validation';

@Injectable()
export class VendorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Helper to ensure default introductory commercial plan exists (1200 bps = 12%)
   */
  async getOrCreateDefaultCommissionPlan() {
    let plan = await this.prisma.commissionPlan.findFirst({
      where: { name: 'Standard Street Food Partner (12%)' },
    });
    if (!plan) {
      plan = await this.prisma.commissionPlan.create({
        data: {
          name: 'Standard Street Food Partner (12%)',
          commissionBps: 1200, // 12% introductory rate
          effectiveFrom: new Date(),
          feeRules: {
            deliveryShareBps: 0,
            packagingCappedPaise: 2000,
          },
          approvedBy: 'SYSTEM_POLICY',
        },
      });
    }
    return plan;
  }

  /**
   * STEP 1 & 2: Create a draft vendor application
   */
  async createDraft(user: AuthenticatedUser, input: CreateVendorDraft) {
    const validated = CreateVendorDraftSchema.parse(input);
    const defaultPlan = await this.getOrCreateDefaultCommissionPlan();

    const vendor = await this.prisma.$transaction(async (tx) => {
      const createdVendor = await tx.vendor.create({
        data: {
          displayName: validated.display_name,
          legalName: validated.legal_name,
          entityType: validated.entity_type,
          description: validated.description,
          operatingCity: validated.operating_city,
          primaryCuisine: validated.primary_cuisine,
          contactPhone: validated.contact_phone || user.phoneE164,
          socialLinks: validated.social_links as any,
          onboardingStatus: 'DRAFT',
          status: 'PENDING',
          commissionPlanId: defaultPlan.id,
        },
      });

      // Assign current user as Vendor Owner
      await tx.vendorMember.create({
        data: {
          vendorId: createdVendor.id,
          userId: user.id,
          role: 'OWNER',
          active: true,
        },
      });

      // Grant vendor_owner role
      await tx.roleGrant.create({
        data: {
          userId: user.id,
          role: 'VENDOR_OWNER',
          resourceType: 'vendor',
          resourceId: createdVendor.id,
          active: true,
        },
      });

      // Record initial commercial terms agreement draft
      await tx.vendorCommissionAgreement.create({
        data: {
          vendorId: createdVendor.id,
          planId: defaultPlan.id,
          effectiveFrom: new Date(),
        },
      });

      return createdVendor;
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'VENDOR_DRAFT_CREATED',
      resourceType: 'vendor',
      resourceId: vendor.id,
      diff: { displayName: vendor.displayName, entityType: vendor.entityType },
    });

    return vendor;
  }

  /**
   * Get vendor profile for authorized user
   */
  async getVendorProfile(user: AuthenticatedUser, vendorId?: string) {
    let targetVendorId = vendorId;

    if (!targetVendorId) {
      const activeMembership = user.vendorMemberships?.find((m) => m.active);
      if (!activeMembership) {
        // Find if user has any vendor member record in database directly
        const member = await this.prisma.vendorMember.findFirst({
          where: { userId: user.id, active: true },
        });
        if (!member) {
          throw new NotFoundException({
            code: 'NO_VENDOR_ASSOCIATION',
            message: 'You do not currently belong to any vendor business',
          });
        }
        targetVendorId = member.vendorId;
      } else {
        targetVendorId = activeMembership.vendorId;
      }
    }

    if (!canAccessVendor(user, targetVendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to view this vendor profile',
      });
    }

    const vendor = await this.prisma.vendor.findUnique({
      where: { id: targetVendorId },
      include: {
        commissionPlan: true,
        agreements: {
          orderBy: { effectiveFrom: 'desc' },
          take: 5,
        },
        complianceDocs: true,
        outlets: true,
        members: {
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
                email: true,
                phoneE164: true,
              },
            },
          },
        },
      },
    });

    if (!vendor) {
      throw new NotFoundException({
        code: 'VENDOR_NOT_FOUND',
        message: `Vendor '${targetVendorId}' not found`,
      });
    }

    return vendor;
  }

  /**
   * Update draft or additional info
   */
  async updateDraft(user: AuthenticatedUser, vendorId: string, input: UpdateVendorDraft) {
    if (!canAccessVendor(user, vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to edit this vendor profile',
      });
    }

    const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId } });
    if (!vendor) {
      throw new NotFoundException({ code: 'VENDOR_NOT_FOUND', message: 'Vendor not found' });
    }

    // Only editable when DRAFT or INFO_REQUIRED
    if (vendor.onboardingStatus !== 'DRAFT' && vendor.onboardingStatus !== 'INFO_REQUIRED') {
      throw new BadRequestException({
        code: 'INVALID_STATE_FOR_EDIT',
        message: `Vendor application in state '${vendor.onboardingStatus}' cannot be edited directly`,
      });
    }

    const validated = UpdateVendorDraftSchema.parse(input);

    const updated = await this.prisma.vendor.update({
      where: { id: vendorId },
      data: {
        displayName: validated.display_name ?? undefined,
        legalName: validated.legal_name ?? undefined,
        entityType: validated.entity_type ?? undefined,
        description: validated.description !== undefined ? validated.description : undefined,
        logoObjectKey:
          validated.logo_object_key !== undefined ? validated.logo_object_key : undefined,
        operatingCity: validated.operating_city ?? undefined,
        primaryCuisine:
          validated.primary_cuisine !== undefined ? validated.primary_cuisine : undefined,
        contactPhone: validated.contact_phone !== undefined ? validated.contact_phone : undefined,
        fssaiLicenseNumber:
          validated.fssai_license_number !== undefined ? validated.fssai_license_number : undefined,
        gstin: validated.gstin !== undefined ? validated.gstin : undefined,
        socialLinks: validated.social_links ? (validated.social_links as any) : undefined,
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'VENDOR_DRAFT_UPDATED',
      resourceType: 'vendor',
      resourceId: vendorId,
      diff: validated as any,
    });

    return updated;
  }

  /**
   * STEP 6: Submit completed application for administrative review
   */
  async submitOnboarding(user: AuthenticatedUser, vendorId: string) {
    SubmitVendorOnboardingSchema.parse({ vendor_id: vendorId });

    if (!canAccessVendor(user, vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to submit this vendor application',
      });
    }

    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { outlets: true },
    });

    if (!vendor) {
      throw new NotFoundException({ code: 'VENDOR_NOT_FOUND', message: 'Vendor not found' });
    }

    const currentStatus = vendor.onboardingStatus.toLowerCase() as VendorOnboardingStatus;
    if (!canTransitionVendorOnboarding(currentStatus, VendorOnboardingStatus.SUBMITTED)) {
      throw new BadRequestException({
        code: 'INVALID_TRANSITION',
        message: `Cannot transition onboarding from '${vendor.onboardingStatus}' to 'SUBMITTED'`,
      });
    }

    // Require at least one outlet before submission
    if (!vendor.outlets || vendor.outlets.length === 0) {
      throw new BadRequestException({
        code: 'OUTLET_REQUIRED',
        message: 'At least one outlet must be created before submitting onboarding application',
      });
    }

    const updated = await this.prisma.vendor.update({
      where: { id: vendorId },
      data: {
        onboardingStatus: 'SUBMITTED',
        rejectionReason: null,
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'VENDOR_ONBOARDING_SUBMITTED',
      resourceType: 'vendor',
      resourceId: vendorId,
    });

    return updated;
  }

  /**
   * Accept commercial terms agreement
   */
  async acceptCommercialTerms(user: AuthenticatedUser, vendorId: string, planId: string) {
    if (!canAccessVendor(user, vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to accept agreements for this vendor',
      });
    }

    const plan = await this.prisma.commissionPlan.findUnique({ where: { id: planId } });
    if (!plan) {
      throw new NotFoundException({
        code: 'PLAN_NOT_FOUND',
        message: 'Commission plan not found',
      });
    }

    const agreement = await this.prisma.vendorCommissionAgreement.create({
      data: {
        vendorId,
        planId,
        effectiveFrom: new Date(),
      },
    });

    await this.prisma.vendor.update({
      where: { id: vendorId },
      data: { commissionPlanId: planId },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'COMMERCIAL_TERMS_ACCEPTED',
      resourceType: 'vendor',
      resourceId: vendorId,
      diff: { planId, commissionBps: plan.commissionBps },
    });

    return agreement;
  }

  /**
   * Upload or attach compliance verification document
   */
  async uploadComplianceDoc(
    user: AuthenticatedUser,
    vendorId: string,
    docData: {
      documentType: string;
      encryptedObjectKey: string;
      issuingAuthority?: string;
      registrationNoEncrypted?: string;
      validFrom?: string;
      validTo?: string;
      metadataJson?: Record<string, unknown>;
    },
  ) {
    if (!canAccessVendor(user, vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to upload compliance documents for this vendor',
      });
    }

    const doc = await this.prisma.vendorComplianceDoc.create({
      data: {
        vendorId,
        documentType: docData.documentType,
        encryptedObjectKey: docData.encryptedObjectKey,
        issuingAuthority: docData.issuingAuthority,
        registrationNoEncrypted: docData.registrationNoEncrypted,
        validFrom: docData.validFrom ? new Date(docData.validFrom) : null,
        validTo: docData.validTo ? new Date(docData.validTo) : null,
        verificationStatus: 'PENDING',
        metadataJson: (docData.metadataJson || {}) as any,
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'COMPLIANCE_DOC_UPLOADED',
      resourceType: 'vendor_compliance_doc',
      resourceId: doc.id,
      diff: { vendorId, documentType: docData.documentType },
    });

    return doc;
  }

  /**
   * =========================================================================
   * OUTLETS MANAGEMENT
   * =========================================================================
   */

  async createOutlet(user: AuthenticatedUser, vendorId: string, input: CreateOutlet) {
    if (!canAccessVendor(user, vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to create outlets for this vendor',
      });
    }

    const validated = CreateOutletSchema.parse(input);

    const outlet = await this.prisma.outlet.create({
      data: {
        vendorId,
        name: validated.name,
        description: validated.description,
        outletType: validated.outlet_type,
        currentServingLocation: validated.current_serving_location,
        pickupAddress: validated.pickup_address,
        pincode: validated.pincode,
        contactPhone: validated.contact_phone,
        latitude: validated.latitude,
        longitude: validated.longitude,
        scheduleJson: validated.schedule_json as any,
        capacity: validated.capacity,
        prepMinutes: validated.prep_minutes,
        serviceRadiusKmCap: validated.service_radius_km_cap,
        serviceZoneId: validated.service_zone_id,
        isActive: false, // Inactive until vendor is approved
        isPaused: true,
        verificationState: 'UNVERIFIED',
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'OUTLET_CREATED',
      resourceType: 'outlet',
      resourceId: outlet.id,
      diff: { name: outlet.name, latitude: outlet.latitude, longitude: outlet.longitude },
    });

    return outlet;
  }

  async listVendorOutlets(user: AuthenticatedUser, vendorId: string) {
    if (!canAccessVendor(user, vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to list outlets for this vendor',
      });
    }

    return this.prisma.outlet.findMany({
      where: { vendorId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOutlet(user: AuthenticatedUser, outletId: string) {
    const outlet = await this.prisma.outlet.findUnique({
      where: { id: outletId },
      include: {
        vendor: true,
        serviceZone: true,
        shiftExceptions: {
          orderBy: { beginsAt: 'desc' },
          take: 5,
        },
      },
    });

    if (!outlet) {
      throw new NotFoundException({
        code: 'OUTLET_NOT_FOUND',
        message: `Outlet '${outletId}' not found`,
      });
    }

    if (!canAccessVendor(user, outlet.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to view this outlet',
      });
    }

    return outlet;
  }

  async updateOutlet(user: AuthenticatedUser, outletId: string, input: UpdateOutlet) {
    const existing = await this.prisma.outlet.findUnique({
      where: { id: outletId },
      include: { vendor: true },
    });

    if (!existing) {
      throw new NotFoundException({ code: 'OUTLET_NOT_FOUND', message: 'Outlet not found' });
    }

    if (!canAccessVendor(user, existing.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to update this outlet',
      });
    }

    const validated = UpdateOutletSchema.parse(input);

    const updated = await this.prisma.outlet.update({
      where: { id: outletId },
      data: {
        name: validated.name ?? undefined,
        description: validated.description !== undefined ? validated.description : undefined,
        currentServingLocation:
          validated.current_serving_location !== undefined
            ? validated.current_serving_location
            : undefined,
        pickupAddress: validated.pickup_address ?? undefined,
        pincode: validated.pincode !== undefined ? validated.pincode : undefined,
        contactPhone: validated.contact_phone !== undefined ? validated.contact_phone : undefined,
        latitude: validated.latitude ?? undefined,
        longitude: validated.longitude ?? undefined,
        scheduleJson: validated.schedule_json ? (validated.schedule_json as any) : undefined,
        capacity: validated.capacity ?? undefined,
        prepMinutes: validated.prep_minutes ?? undefined,
        serviceRadiusKmCap: validated.service_radius_km_cap ?? undefined,
        serviceZoneId:
          validated.service_zone_id !== undefined ? validated.service_zone_id : undefined,
      },
    });

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: 'OUTLET_UPDATED',
      resourceType: 'outlet',
      resourceId: outletId,
      diff: validated as any,
    });

    return updated;
  }

  async toggleOutletPause(
    user: AuthenticatedUser,
    outletId: string,
    isPaused: boolean,
    reason?: string,
    pausedUntil?: string,
  ) {
    const existing = await this.prisma.outlet.findUnique({
      where: { id: outletId },
      include: { vendor: true },
    });

    if (!existing) {
      throw new NotFoundException({ code: 'OUTLET_NOT_FOUND', message: 'Outlet not found' });
    }

    if (!canAccessVendor(user, existing.vendorId)) {
      throw new ForbiddenException({
        code: 'ACCESS_DENIED',
        message: 'You are not authorized to change operational status of this outlet',
      });
    }

    if (!isPaused && existing.vendor.status === 'SUSPENDED') {
      throw new BadRequestException({
        code: 'VENDOR_SUSPENDED',
        message: 'Cannot open outlet while vendor organization is administratively suspended',
      });
    }

    const updated = await this.prisma.outlet.update({
      where: { id: outletId },
      data: { isPaused },
    });

    if (isPaused && reason) {
      await this.prisma.outletShiftException.create({
        data: {
          outletId,
          beginsAt: new Date(),
          endsAt: pausedUntil ? new Date(pausedUntil) : new Date(Date.now() + 2 * 60 * 60 * 1000), // Default 2 hours
          status: 'closed',
          reason,
        },
      });
    }

    await this.auditService.logEvent({
      actorUserId: user.id,
      actorRole: 'vendor_owner',
      action: isPaused ? 'OUTLET_PAUSED' : 'OUTLET_RESUMED',
      resourceType: 'outlet',
      resourceId: outletId,
      diff: { isPaused, reason },
    });

    return updated;
  }

  /**
   * =========================================================================
   * ADMINISTRATIVE REVIEW (Ops Admin / Super Admin)
   * =========================================================================
   */

  async listApplications(status?: string) {
    const where: any = {};
    if (status) {
      where.onboardingStatus = status.toUpperCase();
    }

    return this.prisma.vendor.findMany({
      where,
      include: {
        outlets: true,
        complianceDocs: true,
        commissionPlan: true,
        members: {
          include: {
            user: {
              select: {
                id: true,
                displayName: true,
                email: true,
                phoneE164: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async reviewApplication(
    adminUser: AuthenticatedUser,
    vendorId: string,
    input: ReviewVendorApplication,
  ) {
    const validated = ReviewVendorApplicationSchema.parse(input);

    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { outlets: true },
    });

    if (!vendor) {
      throw new NotFoundException({ code: 'VENDOR_NOT_FOUND', message: 'Vendor not found' });
    }

    const currentStatus = vendor.onboardingStatus.toLowerCase() as VendorOnboardingStatus;
    let targetStatus: VendorOnboardingStatus;

    if (validated.action === 'approve') {
      targetStatus = VendorOnboardingStatus.APPROVED;
    } else if (validated.action === 'reject') {
      targetStatus = VendorOnboardingStatus.REJECTED;
    } else if (validated.action === 'request_info') {
      targetStatus = VendorOnboardingStatus.INFO_REQUIRED;
    } else {
      targetStatus = VendorOnboardingStatus.SUSPENDED;
    }

    if (!canTransitionVendorOnboarding(currentStatus, targetStatus)) {
      throw new BadRequestException({
        code: 'INVALID_TRANSITION',
        message: `Cannot transition application from '${currentStatus}' to '${targetStatus}'`,
      });
    }

    const result = await this.prisma.$transaction(async (tx) => {
      let commissionPlanId = vendor.commissionPlanId;

      // Handle custom commission rate if specified by administrator
      if (validated.action === 'approve' && validated.commission_bps) {
        const customPlan = await tx.commissionPlan.create({
          data: {
            name: `Approved Rate for ${vendor.displayName} (${validated.commission_bps / 100}%)`,
            commissionBps: validated.commission_bps,
            effectiveFrom: new Date(),
            approvedBy: adminUser.displayName || adminUser.id,
            feeRules: { packagingCappedPaise: 2000 },
          },
        });
        commissionPlanId = customPlan.id;

        await tx.vendorCommissionAgreement.create({
          data: {
            vendorId,
            planId: customPlan.id,
            effectiveFrom: new Date(),
          },
        });
      }

      const updatedVendor = await tx.vendor.update({
        where: { id: vendorId },
        data: {
          onboardingStatus: targetStatus.toUpperCase() as any,
          status:
            validated.action === 'approve'
              ? 'APPROVED'
              : validated.action === 'suspend'
                ? 'SUSPENDED'
                : validated.action === 'reject'
                  ? 'REJECTED'
                  : vendor.status,
          reviewNotes: validated.notes || null,
          rejectionReason: validated.reason || null,
          reviewedBy: adminUser.displayName || adminUser.id,
          reviewedAt: new Date(),
          commissionPlanId,
        },
      });

      // Update outlet states based on decision
      if (validated.action === 'approve') {
        await tx.outlet.updateMany({
          where: { vendorId },
          data: {
            verificationState: 'VERIFIED',
            isActive: true,
            isPaused: false,
          },
        });
      } else if (validated.action === 'suspend' || validated.action === 'reject') {
        await tx.outlet.updateMany({
          where: { vendorId },
          data: {
            isActive: false,
            isPaused: true,
          },
        });
      }

      return updatedVendor;
    });

    await this.auditService.logEvent({
      actorUserId: adminUser.id,
      actorRole: 'admin_ops',
      action: `VENDOR_APPLICATION_${validated.action.toUpperCase()}`,
      resourceType: 'vendor',
      resourceId: vendorId,
      diff: { action: validated.action, reason: validated.reason, notes: validated.notes },
    });

    return result;
  }
}
