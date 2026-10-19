import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../auth/audit.service';
import {
  SupportTicketDto,
  SupportMessageDto,
  SupportTicketStatus,
  SupportTicketPriority,
  AuthenticatedUser,
  RoleType,
  hasRole,
} from '@localbite/shared-types';

export interface CreateTicketParams {
  reporterUserId: string;
  orderId?: string;
  vendorId?: string;
  riderId?: string;
  category: string;
  priority?: SupportTicketPriority;
  description: string;
  attachmentKey?: string;
}

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Creates a support ticket and its initial message.
   */
  async createTicket(params: CreateTicketParams): Promise<SupportTicketDto> {
    if (params.orderId) {
      const order = await this.prisma.order.findUnique({
        where: { id: params.orderId },
      });
      if (!order) {
        throw new NotFoundException(`Order ${params.orderId} not found`);
      }
    }

    const priority = params.priority || SupportTicketPriority.MEDIUM;

    const ticket = await this.prisma.supportTicket.create({
      data: {
        reporterUserId: params.reporterUserId,
        orderId: params.orderId || null,
        vendorId: params.vendorId || null,
        riderId: params.riderId || null,
        category: params.category,
        priority: priority.toUpperCase() as any,
        status: 'OPEN',
        messages: {
          create: {
            senderUserId: params.reporterUserId,
            body: params.description,
            attachmentKey: params.attachmentKey || null,
            isInternal: false,
          },
        },
      },
      include: {
        reporterUser: { select: { displayName: true, phoneE164: true } },
        order: { select: { publicOrderNo: true } },
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        assignedAdmin: { select: { displayName: true } },
        messages: {
          include: { senderUser: { select: { displayName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    await this.audit.logEvent({
      actorUserId: params.reporterUserId,
      action: 'SUPPORT_TICKET_CREATED',
      resourceType: 'support_ticket',
      resourceId: ticket.id,
      diff: {
        category: params.category,
        priority,
        orderId: params.orderId,
      },
    });

    return this.mapTicketToDto(ticket, false);
  }

  /**
   * Retrieves ticket details.
   * Internal notes are only visible to support/ops/super_admin actors.
   */
  async getTicket(id: string, viewer: AuthenticatedUser): Promise<SupportTicketDto> {
    const isOps = hasRole(viewer, [
      RoleType.ADMIN_OPS,
      RoleType.SUPER_ADMIN,
      RoleType.SUPPORT_AGENT,
      RoleType.SUPPORT_SUPERVISOR,
    ]);

    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id },
      include: {
        reporterUser: { select: { displayName: true, phoneE164: true } },
        order: { select: { publicOrderNo: true } },
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        assignedAdmin: { select: { displayName: true } },
        messages: {
          include: { senderUser: { select: { displayName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException(`Support ticket ${id} not found`);
    }

    // Role check: non-ops user can only view tickets they reported or their own vendor/rider ticket
    if (!isOps && ticket.reporterUserId !== viewer.id) {
      const isVendorMember =
        ticket.vendorId && viewer.vendorMemberships?.some((m) => m.vendorId === ticket.vendorId);
      const isRider = ticket.riderId && viewer.riderProfile?.id === ticket.riderId;
      if (!isVendorMember && !isRider) {
        throw new ForbiddenException('Access denied to this support ticket');
      }
    }

    return this.mapTicketToDto(ticket, isOps);
  }

  /**
   * Lists tickets for operations staff with filters.
   */
  async listOpsTickets(params: {
    status?: string;
    priority?: string;
    category?: string;
    unassigned?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<{ tickets: SupportTicketDto[]; total: number }> {
    const whereClause: any = {};

    if (params.status) {
      whereClause.status = params.status.toUpperCase();
    }
    if (params.priority) {
      whereClause.priority = params.priority.toUpperCase();
    }
    if (params.category) {
      whereClause.category = params.category;
    }
    if (params.unassigned) {
      whereClause.assignedAdminId = null;
    }

    const limit = Math.min(Math.max(params.limit || 20, 1), 100);
    const offset = Math.max(params.offset || 0, 0);

    const [tickets, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where: whereClause,
        include: {
          reporterUser: { select: { displayName: true, phoneE164: true } },
          order: { select: { publicOrderNo: true } },
          vendor: { select: { displayName: true } },
          rider: { select: { user: { select: { displayName: true } } } },
          assignedAdmin: { select: { displayName: true } },
          messages: {
            include: { senderUser: { select: { displayName: true } } },
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      this.prisma.supportTicket.count({ where: whereClause }),
    ]);

    return {
      tickets: tickets.map((t) => this.mapTicketToDto(t, true)),
      total,
    };
  }

  /**
   * Lists tickets reported by or belonging to the authenticated user.
   */
  async listUserTickets(user: AuthenticatedUser): Promise<SupportTicketDto[]> {
    const tickets = await this.prisma.supportTicket.findMany({
      where: {
        OR: [
          { reporterUserId: user.id },
          user.riderProfile?.id ? { riderId: user.riderProfile.id } : undefined,
          user.vendorMemberships?.length
            ? { vendorId: { in: user.vendorMemberships.map((m) => m.vendorId) } }
            : undefined,
        ].filter(Boolean) as any[],
      },
      include: {
        reporterUser: { select: { displayName: true, phoneE164: true } },
        order: { select: { publicOrderNo: true } },
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        assignedAdmin: { select: { displayName: true } },
        messages: {
          include: { senderUser: { select: { displayName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return tickets.map((t) => this.mapTicketToDto(t, false));
  }

  /**
   * Assigns a ticket to an administrative agent.
   */
  async assignTicket(
    ticketId: string,
    adminId: string,
    actor: AuthenticatedUser,
  ): Promise<SupportTicketDto> {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
    });
    if (!ticket) {
      throw new NotFoundException(`Ticket ${ticketId} not found`);
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        assignedAdminId: adminId,
        status: ticket.status === 'OPEN' ? 'INVESTIGATING' : ticket.status,
      },
      include: {
        reporterUser: { select: { displayName: true, phoneE164: true } },
        order: { select: { publicOrderNo: true } },
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        assignedAdmin: { select: { displayName: true } },
        messages: {
          include: { senderUser: { select: { displayName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    await this.audit.logEvent({
      actorUserId: actor.id,
      actorRole: actor.roles[0]?.role,
      action: 'SUPPORT_TICKET_ASSIGNED',
      resourceType: 'support_ticket',
      resourceId: ticketId,
      diff: { assignedAdminId: adminId },
    });

    return this.mapTicketToDto(updated, true);
  }

  /**
   * Adds a message to a ticket.
   * If isInternal is true, verifies that actor has administrative privileges.
   */
  async addMessage(
    ticketId: string,
    body: string,
    attachmentKey: string | undefined,
    isInternal: boolean,
    actor: AuthenticatedUser,
  ): Promise<SupportMessageDto> {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
    });
    if (!ticket) {
      throw new NotFoundException(`Ticket ${ticketId} not found`);
    }

    const isOps = hasRole(actor, [
      RoleType.ADMIN_OPS,
      RoleType.SUPER_ADMIN,
      RoleType.SUPPORT_AGENT,
      RoleType.SUPPORT_SUPERVISOR,
    ]);

    if (isInternal && !isOps) {
      throw new ForbiddenException('Only operations staff can post internal notes');
    }

    if (!isOps && ticket.reporterUserId !== actor.id) {
      const isVendorMember =
        ticket.vendorId && actor.vendorMemberships?.some((m) => m.vendorId === ticket.vendorId);
      const isRider = ticket.riderId && actor.riderProfile?.id === ticket.riderId;
      if (!isVendorMember && !isRider) {
        throw new ForbiddenException('Access denied to this ticket');
      }
    }

    const message = await this.prisma.supportMessage.create({
      data: {
        ticketId,
        senderUserId: actor.id,
        body,
        attachmentKey: attachmentKey || null,
        isInternal: isOps ? isInternal : false,
      },
      include: {
        senderUser: { select: { displayName: true } },
      },
    });

    await this.audit.logEvent({
      actorUserId: actor.id,
      actorRole: actor.roles[0]?.role,
      action: isInternal ? 'SUPPORT_INTERNAL_NOTE_ADDED' : 'SUPPORT_MESSAGE_SENT',
      resourceType: 'support_ticket',
      resourceId: ticketId,
    });

    return {
      id: message.id,
      ticketId: message.ticketId,
      senderUserId: message.senderUserId,
      senderName: message.senderUser?.displayName || 'User',
      body: message.body,
      attachmentKey: message.attachmentKey,
      isInternal: message.isInternal,
      createdAt: message.createdAt.toISOString(),
    };
  }

  /**
   * Resolves a support ticket with required resolution notes.
   */
  async resolveTicket(
    ticketId: string,
    resolutionNotes: string,
    actor: AuthenticatedUser,
  ): Promise<SupportTicketDto> {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
    });
    if (!ticket) {
      throw new NotFoundException(`Ticket ${ticketId} not found`);
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status: 'RESOLVED',
        resolutionNotes,
        resolvedAt: new Date(),
      },
      include: {
        reporterUser: { select: { displayName: true, phoneE164: true } },
        order: { select: { publicOrderNo: true } },
        vendor: { select: { displayName: true } },
        rider: { select: { user: { select: { displayName: true } } } },
        assignedAdmin: { select: { displayName: true } },
        messages: {
          include: { senderUser: { select: { displayName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    await this.audit.logEvent({
      actorUserId: actor.id,
      actorRole: actor.roles[0]?.role,
      action: 'SUPPORT_TICKET_RESOLVED',
      resourceType: 'support_ticket',
      resourceId: ticketId,
      diff: { resolutionNotes },
    });

    return this.mapTicketToDto(updated, true);
  }

  private mapTicketToDto(ticket: any, includeInternalMessages: boolean): SupportTicketDto {
    const filteredMessages = ticket.messages
      ? ticket.messages.filter((m: any) => includeInternalMessages || !m.isInternal)
      : [];

    return {
      id: ticket.id,
      orderId: ticket.orderId,
      publicOrderNo: ticket.order?.publicOrderNo || null,
      reporterUserId: ticket.reporterUserId,
      reporterName: ticket.reporterUser?.displayName || 'Unknown Reporter',
      reporterPhone: ticket.reporterUser?.phoneE164 || null,
      vendorId: ticket.vendorId,
      vendorName: ticket.vendor?.displayName || null,
      riderId: ticket.riderId,
      riderName: ticket.rider?.user?.displayName || null,
      category: ticket.category,
      status: ticket.status.toLowerCase() as SupportTicketStatus,
      priority: ticket.priority.toLowerCase() as SupportTicketPriority,
      assignedAdminId: ticket.assignedAdminId,
      assignedAdminName: ticket.assignedAdmin?.displayName || null,
      resolutionNotes: ticket.resolutionNotes,
      createdAt: ticket.createdAt.toISOString(),
      resolvedAt: ticket.resolvedAt ? ticket.resolvedAt.toISOString() : null,
      messages: filteredMessages.map((m: any) => ({
        id: m.id,
        ticketId: m.ticketId,
        senderUserId: m.senderUserId,
        senderName: m.senderUser?.displayName || 'User',
        body: m.body,
        attachmentKey: m.attachmentKey,
        isInternal: m.isInternal,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }
}
