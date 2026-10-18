import { Test, TestingModule } from '@nestjs/testing';
import { SupportService } from './support.service';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import { RoleType, SupportTicketPriority } from '@localbite/shared-types';

describe('SupportService', () => {
  let service: SupportService;
  let prisma: any;
  let audit: any;

  const mockCustomer = {
    id: 'user-cust-123',
    authProviderUid: 'uid-cust-123',
    phoneE164: '+919876543210',
    email: 'customer@example.com',
    displayName: 'Aarav Patel',
    status: 'active' as any,
    locale: 'en-IN',
    roles: [{ id: 'r1', role: RoleType.CUSTOMER, resourceType: 'platform', active: true }],
    vendorMemberships: [],
  };

  const mockAgent = {
    id: 'user-agent-456',
    authProviderUid: 'uid-agent-456',
    phoneE164: '+919876543211',
    email: 'agent@localbite.in',
    displayName: 'Priya Sharma (Support)',
    status: 'active' as any,
    locale: 'en-IN',
    roles: [{ id: 'r2', role: RoleType.SUPPORT_AGENT, resourceType: 'platform', active: true }],
    vendorMemberships: [],
  };

  const mockTicketRecord = {
    id: 'ticket-999',
    orderId: 'order-123',
    reporterUserId: 'user-cust-123',
    vendorId: null,
    riderId: null,
    category: 'food_missing',
    status: 'OPEN',
    priority: 'HIGH',
    assignedAdminId: null,
    resolutionNotes: null,
    createdAt: new Date('2026-10-18T10:00:00Z'),
    resolvedAt: null,
    order: { publicOrderNo: 'LB-261018-001' },
    reporterUser: { displayName: 'Aarav Patel', phoneE164: '+919876543210' },
    vendor: null,
    rider: null,
    assignedAdmin: null,
    messages: [
      {
        id: 'msg-1',
        ticketId: 'ticket-999',
        senderUserId: 'user-cust-123',
        body: 'The Paneer Tikka was missing from my order bag.',
        attachmentKey: null,
        isInternal: false,
        createdAt: new Date('2026-10-18T10:00:00Z'),
        senderUser: { displayName: 'Aarav Patel' },
      },
    ],
  };

  beforeEach(async () => {
    prisma = {
      order: {
        findUnique: jest.fn().mockResolvedValue({ id: 'order-123' }),
      },
      supportTicket: {
        create: jest.fn().mockResolvedValue(mockTicketRecord),
        findUnique: jest.fn().mockResolvedValue(mockTicketRecord),
        findMany: jest.fn().mockResolvedValue([mockTicketRecord]),
        count: jest.fn().mockResolvedValue(1),
        update: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            ...mockTicketRecord,
            ...args.data,
            resolvedAt: args.data.resolvedAt || mockTicketRecord.resolvedAt,
          }),
        ),
      },
      supportMessage: {
        create: jest.fn().mockImplementation((args) =>
          Promise.resolve({
            id: 'msg-new',
            ticketId: args.data.ticketId,
            senderUserId: args.data.senderUserId,
            body: args.data.body,
            attachmentKey: args.data.attachmentKey,
            isInternal: args.data.isInternal,
            createdAt: new Date(),
            senderUser: { displayName: 'Agent' },
          }),
        ),
      },
    };

    audit = {
      logEvent: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SupportService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();

    service = module.get<SupportService>(SupportService);
  });

  it('creates a support ticket with public initial message and records audit log', async () => {
    const ticket = await service.createTicket({
      reporterUserId: mockCustomer.id,
      orderId: 'order-123',
      category: 'food_missing',
      priority: SupportTicketPriority.HIGH,
      description: 'The Paneer Tikka was missing from my order bag.',
    });

    expect(ticket.id).toBe('ticket-999');
    expect(ticket.publicOrderNo).toBe('LB-261018-001');
    expect(ticket.messages.length).toBe(1);
    expect(ticket.messages[0].isInternal).toBe(false);
    expect(audit.logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'SUPPORT_TICKET_CREATED',
        resourceType: 'support_ticket',
      }),
    );
  });

  it('hides internal support notes from customer view', async () => {
    const ticketWithInternalNote = {
      ...mockTicketRecord,
      messages: [
        {
          id: 'msg-1',
          ticketId: 'ticket-999',
          senderUserId: 'user-cust-123',
          body: 'Missing item',
          attachmentKey: null,
          isInternal: false,
          createdAt: new Date(),
          senderUser: { displayName: 'Customer' },
        },
        {
          id: 'msg-2',
          ticketId: 'ticket-999',
          senderUserId: 'user-agent-456',
          body: 'CONFIDENTIAL: Vendor acknowledges kitchen packer missed item.',
          attachmentKey: null,
          isInternal: true,
          createdAt: new Date(),
          senderUser: { displayName: 'Support' },
        },
      ],
    };
    prisma.supportTicket.findUnique.mockResolvedValueOnce(ticketWithInternalNote);

    // Customer views ticket
    const customerView = await service.getTicket('ticket-999', mockCustomer);
    expect(customerView.messages.length).toBe(1);
    expect(customerView.messages[0].isInternal).toBe(false);
    expect(customerView.messages.some((m) => m.body.includes('CONFIDENTIAL'))).toBe(false);

    // Ops agent views ticket
    prisma.supportTicket.findUnique.mockResolvedValueOnce(ticketWithInternalNote);
    const agentView = await service.getTicket('ticket-999', mockAgent);
    expect(agentView.messages.length).toBe(2);
    expect(agentView.messages.some((m) => m.isInternal)).toBe(true);
  });

  it('allows support agent to assign ticket and post response', async () => {
    const assigned = await service.assignTicket('ticket-999', mockAgent.id, mockAgent);
    expect(assigned.assignedAdminId).toBe(mockAgent.id);
    expect(audit.logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'SUPPORT_TICKET_ASSIGNED',
      }),
    );

    const message = await service.addMessage(
      'ticket-999',
      'We have credited an adjustment for the missing item.',
      undefined,
      false,
      mockAgent,
    );
    expect(message.body).toContain('credited an adjustment');
    expect(message.isInternal).toBe(false);
  });

  it('resolves ticket with required resolution notes and immutable audit event', async () => {
    const resolved = await service.resolveTicket(
      'ticket-999',
      'Confirmed missing item with vendor. Initiated partial refund of 150 INR.',
      mockAgent,
    );

    expect(resolved.status).toBe('resolved');
    expect(resolved.resolutionNotes).toContain('Confirmed missing item');
    expect(audit.logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'SUPPORT_TICKET_RESOLVED',
      }),
    );
  });
});
