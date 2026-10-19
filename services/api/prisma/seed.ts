import {
  PrismaClient,
  UserStatus,
  VendorStatus,
  VendorMemberRole,
  OutletVerificationState,
  VegKind,
  RoleType,
  RiderOnboardingStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting LocalBite Development Seed...');

  // 1. Service Zones
  const zoneKoramangala = await prisma.serviceZone.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Koramangala Prime Zone, Bengaluru',
      centerLat: 12.9352,
      centerLng: 77.6245,
      radiusMeters: 5000,
      active: true,
      maxDeliveryMinutes: 25,
      config: { description: 'High-density urban street food delivery zone' },
    },
  });

  const zoneIndiranagar = await prisma.serviceZone.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000002',
      name: 'Indiranagar 100ft Road Zone, Bengaluru',
      centerLat: 12.9719,
      centerLng: 77.6412,
      radiusMeters: 4500,
      active: true,
      maxDeliveryMinutes: 25,
      config: { description: 'Commercial street food & cafe cluster' },
    },
  });

  console.log(`✓ Seeded service zones: ${zoneKoramangala.name}, ${zoneIndiranagar.name}`);

  // 2. Commission Plan
  const standardPlan = await prisma.commissionPlan.upsert({
    where: { id: '10000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '10000000-0000-0000-0000-000000000001',
      name: 'Standard Street-Food Commission Plan (12.5%)',
      commissionBps: 1250, // 12.50%
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      feeRules: { paymentGatewayFeeBps: 180, gstOnCommissionBps: 1800 },
      approvedBy: 'super_admin_seed',
    },
  });

  console.log(`✓ Seeded commission plan: ${standardPlan.name}`);

  // 3. Mock Users
  const customerUser = await prisma.user.upsert({
    where: { authProviderUid: 'mock_firebase_uid_customer_01' },
    update: {},
    create: {
      id: '20000000-0000-0000-0000-000000000001',
      authProviderUid: 'mock_firebase_uid_customer_01',
      phoneE164: '+919876543210',
      email: 'rahul.customer@localbite.test',
      displayName: 'Rahul Verma (Mock Customer)',
      status: UserStatus.ACTIVE,
      locale: 'en-IN',
    },
  });

  const vendorUser = await prisma.user.upsert({
    where: { authProviderUid: 'mock_firebase_uid_vendor_01' },
    update: {},
    create: {
      id: '20000000-0000-0000-0000-000000000002',
      authProviderUid: 'mock_firebase_uid_vendor_01',
      phoneE164: '+919876543211',
      email: 'anand.chaat@localbite.test',
      displayName: 'Anand Kumar (Vendor Owner)',
      status: UserStatus.ACTIVE,
      locale: 'en-IN',
    },
  });

  const riderUser = await prisma.user.upsert({
    where: { authProviderUid: 'mock_firebase_uid_rider_01' },
    update: {},
    create: {
      id: '20000000-0000-0000-0000-000000000003',
      authProviderUid: 'mock_firebase_uid_rider_01',
      phoneE164: '+919876543212',
      email: 'suresh.rider@localbite.test',
      displayName: 'Suresh Kumar (Delivery Partner)',
      status: UserStatus.ACTIVE,
      locale: 'en-IN',
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { authProviderUid: 'mock_firebase_uid_admin_01' },
    update: {},
    create: {
      id: '20000000-0000-0000-0000-000000000004',
      authProviderUid: 'mock_firebase_uid_admin_01',
      phoneE164: '+919876543213',
      email: 'ops.lead@localbite.test',
      displayName: 'LocalBite Ops Lead',
      status: UserStatus.ACTIVE,
      locale: 'en-IN',
    },
  });

  console.log('✓ Seeded mock identity accounts');

  // 4. Role Grants
  await prisma.roleGrant.upsert({
    where: {
      userId_role_resourceType_resourceId: {
        userId: customerUser.id,
        role: RoleType.CUSTOMER,
        resourceType: 'platform',
        resourceId: 'localbite-in',
      },
    },
    update: {},
    create: {
      userId: customerUser.id,
      role: RoleType.CUSTOMER,
      resourceType: 'platform',
      resourceId: 'localbite-in',
      active: true,
    },
  });

  await prisma.roleGrant.upsert({
    where: {
      userId_role_resourceType_resourceId: {
        userId: adminUser.id,
        role: RoleType.ADMIN_OPS,
        resourceType: 'platform',
        resourceId: 'localbite-in',
      },
    },
    update: {},
    create: {
      userId: adminUser.id,
      role: RoleType.ADMIN_OPS,
      resourceType: 'platform',
      resourceId: 'localbite-in',
      active: true,
    },
  });

  // 5. Customer Delivery Address
  await prisma.address.upsert({
    where: { id: '30000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '30000000-0000-0000-0000-000000000001',
      userId: customerUser.id,
      label: 'Home',
      recipientName: 'Rahul Verma',
      phoneE164: '+919876543210',
      line1: 'Flat 302, Palm Haven Apartments',
      line2: '17th Main, 4th Block',
      landmark: 'Near BDA Complex',
      locality: 'Koramangala',
      city: 'Bengaluru',
      postcode: '560034',
      latitude: 12.935,
      longitude: 77.624,
      isDefault: true,
      serviceNote: 'Leave with security if not answering call',
    },
  });

  // 6. Vendor Organization & Members
  const vendorAnand = await prisma.vendor.upsert({
    where: { id: '40000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '40000000-0000-0000-0000-000000000001',
      legalName: 'Anand Sweets & Savouries India Pvt Ltd',
      displayName: 'Anand Chaat Corner',
      entityType: 'stall',
      status: VendorStatus.APPROVED,
      commissionPlanId: standardPlan.id,
      contactPhone: '+919876543211',
      fssaiLicenseNumber: '11223344556677',
      gstin: '29AAAAA0000A1Z5',
    },
  });

  await prisma.vendorMember.upsert({
    where: {
      vendorId_userId_role: {
        vendorId: vendorAnand.id,
        userId: vendorUser.id,
        role: VendorMemberRole.OWNER,
      },
    },
    update: {},
    create: {
      vendorId: vendorAnand.id,
      userId: vendorUser.id,
      role: VendorMemberRole.OWNER,
      active: true,
    },
  });

  // 7. Physical Street-Food Outlet
  const outletAnand = await prisma.outlet.upsert({
    where: { id: '50000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '50000000-0000-0000-0000-000000000001',
      vendorId: vendorAnand.id,
      name: 'Anand Chaat - Koramangala 5th Block',
      description: 'Famous Bangalore street-style Pani Puri, Sev Puri & Dahi Chaats',
      pickupAddress: 'Stall 14, 5th Block Commercial Arcade, Koramangala, Bengaluru',
      latitude: 12.9348,
      longitude: 77.62,
      capacity: 8,
      prepMinutes: 10,
      serviceRadiusKmCap: 5.0,
      isActive: true,
      isPaused: false,
      verificationState: OutletVerificationState.VERIFIED,
      scheduleJson: {
        monday: { open: '12:00', close: '22:30' },
        tuesday: { open: '12:00', close: '22:30' },
        wednesday: { open: '12:00', close: '22:30' },
        thursday: { open: '12:00', close: '22:30' },
        friday: { open: '12:00', close: '23:00' },
        saturday: { open: '11:30', close: '23:00' },
        sunday: { open: '11:30', close: '23:00' },
      },
    },
  });

  console.log(`✓ Seeded outlet: ${outletAnand.name}`);

  // 8. Menu Categories & Items
  const categoryChaat = await prisma.menuCategory.upsert({
    where: { id: '60000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '60000000-0000-0000-0000-000000000001',
      outletId: outletAnand.id,
      name: 'Street Chaat Specials',
      sortOrder: 1,
      isActive: true,
    },
  });

  const paniPuri = await prisma.menuItem.upsert({
    where: {
      outletId_id: { outletId: outletAnand.id, id: '70000000-0000-0000-0000-000000000001' },
    },
    update: {},
    create: {
      id: '70000000-0000-0000-0000-000000000001',
      outletId: outletAnand.id,
      categoryId: categoryChaat.id,
      name: 'Golgappa / Pani Puri (6 Pcs)',
      description: 'Crispy puris filled with spiced potato-chickpea mash and tangy mint water',
      basePricePaise: 6000n, // ₹60.00
      vegKind: VegKind.VEG,
      available: true,
      maxQtyPerOrder: 5,
      preparationMinutes: 5,
      taxCategoryCode: 'FOOD_GST_5',
    },
  });

  const dahiPuri = await prisma.menuItem.upsert({
    where: {
      outletId_id: { outletId: outletAnand.id, id: '70000000-0000-0000-0000-000000000002' },
    },
    update: {},
    create: {
      id: '70000000-0000-0000-0000-000000000002',
      outletId: outletAnand.id,
      categoryId: categoryChaat.id,
      name: 'Dahi Batata Puri (6 Pcs)',
      description: 'Crisp puris drenched in fresh sweet curd, tamarind chutney, and fine sev',
      basePricePaise: 9000n, // ₹90.00
      vegKind: VegKind.VEG,
      available: true,
      maxQtyPerOrder: 5,
      preparationMinutes: 7,
      taxCategoryCode: 'FOOD_GST_5',
    },
  });

  // Customization Options for Dahi Puri
  const optGroupSpice = await prisma.menuOptionGroup.upsert({
    where: { id: '80000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '80000000-0000-0000-0000-000000000001',
      menuItemId: dahiPuri.id,
      name: 'Spice Level',
      minSelect: 1,
      maxSelect: 1,
      sortOrder: 1,
    },
  });

  await prisma.menuOption.upsert({
    where: { id: '81000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '81000000-0000-0000-0000-000000000001',
      groupId: optGroupSpice.id,
      name: 'Medium Spicy (Recommended)',
      deltaPricePaise: 0n,
      available: true,
    },
  });

  await prisma.menuOption.upsert({
    where: { id: '81000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '81000000-0000-0000-0000-000000000002',
      groupId: optGroupSpice.id,
      name: 'Extra Teekha (Spicy)',
      deltaPricePaise: 0n,
      available: true,
    },
  });

  console.log(`✓ Seeded menu items: ${paniPuri.name}, ${dahiPuri.name}`);

  // 8b. Second Vendor & Outlet: Annapurna Tiffin Stall (for multi-outlet discovery and single-outlet cart rule testing)
  const vendorAnnapurna = await prisma.vendor.upsert({
    where: { id: '40000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '40000000-0000-0000-0000-000000000002',
      legalName: 'Annapurna Authentic Tiffins LLP',
      displayName: 'Annapurna Tiffin Stall',
      entityType: 'stall',
      status: VendorStatus.APPROVED,
      commissionPlanId: standardPlan.id,
      contactPhone: '+919876543214',
      fssaiLicenseNumber: '22334455667788',
      gstin: '29BBBBB1111B2Z6',
    },
  });

  const outletAnnapurna = await prisma.outlet.upsert({
    where: { id: '50000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '50000000-0000-0000-0000-000000000002',
      vendorId: vendorAnnapurna.id,
      name: 'Annapurna Tiffin - Koramangala 4th Block',
      description:
        'Authentic Bangalore thatte idli, crispy benne masala dosa and degree filter coffee',
      pickupAddress: 'Plot 22, 17th Main, 4th Block, Koramangala, Bengaluru',
      latitude: 12.9335,
      longitude: 77.6255,
      capacity: 10,
      prepMinutes: 8,
      serviceRadiusKmCap: 5.0,
      isActive: true,
      isPaused: false,
      verificationState: OutletVerificationState.VERIFIED,
      scheduleJson: {
        monday: { open: '07:00', close: '22:00' },
        tuesday: { open: '07:00', close: '22:00' },
        wednesday: { open: '07:00', close: '22:00' },
        thursday: { open: '07:00', close: '22:00' },
        friday: { open: '07:00', close: '22:30' },
        saturday: { open: '06:30', close: '22:30' },
        sunday: { open: '06:30', close: '22:30' },
      },
    },
  });

  const categoryTiffin = await prisma.menuCategory.upsert({
    where: { id: '60000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '60000000-0000-0000-0000-000000000002',
      outletId: outletAnnapurna.id,
      name: 'South Indian Tiffin Staples',
      sortOrder: 1,
      isActive: true,
    },
  });

  const thatteIdli = await prisma.menuItem.upsert({
    where: {
      outletId_id: { outletId: outletAnnapurna.id, id: '70000000-0000-0000-0000-000000000003' },
    },
    update: {},
    create: {
      id: '70000000-0000-0000-0000-000000000003',
      outletId: outletAnnapurna.id,
      categoryId: categoryTiffin.id,
      name: 'Steaming Thatte Idli (2 Pcs)',
      description:
        'Soft pillow-like plate idlis served with spicy red chutney, coconut chutney and hot sambar',
      basePricePaise: 5000n, // ₹50.00
      vegKind: VegKind.VEG,
      available: true,
      maxQtyPerOrder: 6,
      preparationMinutes: 5,
      taxCategoryCode: 'FOOD_GST_5',
    },
  });

  const optGroupPodi = await prisma.menuOptionGroup.upsert({
    where: { id: '80000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '80000000-0000-0000-0000-000000000002',
      menuItemId: thatteIdli.id,
      name: 'Extra Toppings',
      minSelect: 0,
      maxSelect: 2,
      sortOrder: 1,
    },
  });

  await prisma.menuOption.upsert({
    where: { id: '81000000-0000-0000-0000-000000000003' },
    update: {},
    create: {
      id: '81000000-0000-0000-0000-000000000003',
      groupId: optGroupPodi.id,
      name: 'Gunpowder Podi & Ghee Dip',
      deltaPricePaise: 1500n, // +₹15.00
      available: true,
    },
  });

  const masalaDosa = await prisma.menuItem.upsert({
    where: {
      outletId_id: { outletId: outletAnnapurna.id, id: '70000000-0000-0000-0000-000000000004' },
    },
    update: {},
    create: {
      id: '70000000-0000-0000-0000-000000000004',
      outletId: outletAnnapurna.id,
      categoryId: categoryTiffin.id,
      name: 'Crispy Benne Masala Dosa',
      description: 'Crispy golden crepe with potato palya and fresh white butter',
      basePricePaise: 8000n, // ₹80.00
      vegKind: VegKind.VEG,
      available: true,
      maxQtyPerOrder: 5,
      preparationMinutes: 8,
      taxCategoryCode: 'FOOD_GST_5',
    },
  });

  console.log(
    `✓ Seeded outlet: ${outletAnnapurna.name} with items ${thatteIdli.name}, ${masalaDosa.name}`,
  );

  // 9. Delivery Partner Profile
  await prisma.rider.upsert({
    where: { userId: riderUser.id },
    update: {},
    create: {
      id: '90000000-0000-0000-0000-000000000001',
      userId: riderUser.id,
      onboardingStatus: RiderOnboardingStatus.APPROVED,
      vehicleType: 'electric_scooter',
      available: true,
      lastOnlineAt: new Date(),
      paymentAccountRef: 'vpa_suresh@upi',
    },
  });

  console.log('✓ Seeded delivery partner rider profile');

  // 10. Financial Ledger Accounts
  const accountsToSeed = [
    {
      id: 'a0000000-0000-0000-0000-000000000001',
      ownerType: 'platform',
      accountType: 'cash_clearing',
    },
    {
      id: 'a0000000-0000-0000-0000-000000000002',
      ownerType: 'platform',
      accountType: 'platform_commission_revenue',
    },
    {
      id: 'a0000000-0000-0000-0000-000000000003',
      ownerType: 'platform',
      accountType: 'gst_output_payable',
    },
    {
      id: 'a0000000-0000-0000-0000-000000000004',
      ownerType: 'vendor',
      ownerId: vendorAnand.id,
      accountType: 'vendor_payable',
    },
    {
      id: 'a0000000-0000-0000-0000-000000000005',
      ownerType: 'rider',
      ownerId: '90000000-0000-0000-0000-000000000001',
      accountType: 'rider_payable',
    },
  ];

  for (const acc of accountsToSeed) {
    await prisma.ledgerAccount.upsert({
      where: {
        ownerType_ownerId_accountType_currency: {
          ownerType: acc.ownerType,
          ownerId: acc.ownerId || null,
          accountType: acc.accountType,
          currency: 'INR',
        },
      },
      update: {},
      create: {
        id: acc.id,
        ownerType: acc.ownerType,
        ownerId: acc.ownerId || null,
        accountType: acc.accountType,
        currency: 'INR',
      },
    });
  }

  console.log('✓ Seeded double-entry ledger accounts');
  console.log('🎉 Development seed finished successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
