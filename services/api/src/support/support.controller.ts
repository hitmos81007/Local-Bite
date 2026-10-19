import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { SupportService } from './support.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RoleType,
  AuthenticatedUser,
  SupportTicketDto,
  SupportMessageDto,
} from '@localbite/shared-types';
import {
  CreateSupportTicketSchema,
  CreateSupportMessageSchema,
  ResolveSupportTicketSchema,
} from '@localbite/shared-validation';

@Controller()
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  // =========================================================================
  // OPERATIONS / ADMIN ENDPOINTS
  // =========================================================================

  @Get(['v1/ops/tickets', 'v1/ops/support/tickets'])
  @Roles(
    RoleType.ADMIN_OPS,
    RoleType.SUPER_ADMIN,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
  )
  async listOpsTickets(
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('category') category?: string,
    @Query('unassigned') unassigned?: string,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ): Promise<{ status: string; tickets: SupportTicketDto[]; total: number }> {
    const result = await this.supportService.listOpsTickets({
      status,
      priority,
      category,
      unassigned: unassigned === 'true',
      limit: limitStr ? parseInt(limitStr, 10) : 20,
      offset: offsetStr ? parseInt(offsetStr, 10) : 0,
    });

    return {
      status: 'ok',
      tickets: result.tickets,
      total: result.total,
    };
  }

  @Get(['v1/ops/tickets/:id', 'v1/ops/support/tickets/:id'])
  @Roles(
    RoleType.ADMIN_OPS,
    RoleType.SUPER_ADMIN,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
  )
  async getOpsTicket(
    @Param('id') ticketId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; ticket: SupportTicketDto }> {
    const ticket = await this.supportService.getTicket(ticketId, user);
    return { status: 'ok', ticket };
  }

  @Post(['v1/ops/tickets/:id/assign', 'v1/ops/support/tickets/:id/assign'])
  @Roles(
    RoleType.ADMIN_OPS,
    RoleType.SUPER_ADMIN,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
  )
  async assignTicket(
    @Param('id') ticketId: string,
    @Body('assigned_admin_id') assignedAdminId: string,
    @Body('assignedAdminId') assignedAdminIdAlt: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; ticket: SupportTicketDto }> {
    const adminId = assignedAdminIdAlt || assignedAdminId || user.id;
    const ticket = await this.supportService.assignTicket(ticketId, adminId, user);
    return { status: 'ok', ticket };
  }

  @Post([
    'v1/ops/tickets/:id/respond',
    'v1/ops/tickets/:id/messages',
    'v1/ops/support/tickets/:id/respond',
    'v1/ops/support/tickets/:id/messages',
  ])
  @Roles(
    RoleType.ADMIN_OPS,
    RoleType.SUPER_ADMIN,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
  )
  async respondTicket(
    @Param('id') ticketId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; message: SupportMessageDto }> {
    const parsed = CreateSupportMessageSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid support message',
        details: parsed.error.issues,
      });
    }

    const { body: text, attachmentKey, isInternal } = parsed.data;
    const message = await this.supportService.addMessage(
      ticketId,
      text,
      attachmentKey,
      isInternal,
      user,
    );

    return { status: 'ok', message };
  }

  @Post(['v1/ops/tickets/:id/resolve', 'v1/ops/support/tickets/:id/resolve'])
  @Roles(
    RoleType.ADMIN_OPS,
    RoleType.SUPER_ADMIN,
    RoleType.SUPPORT_AGENT,
    RoleType.SUPPORT_SUPERVISOR,
  )
  async resolveTicket(
    @Param('id') ticketId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; ticket: SupportTicketDto }> {
    const parsed = ResolveSupportTicketSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid ticket resolution payload',
        details: parsed.error.issues,
      });
    }

    const ticket = await this.supportService.resolveTicket(
      ticketId,
      parsed.data.resolutionNotes,
      user,
    );

    return { status: 'ok', ticket };
  }

  // =========================================================================
  // CUSTOMER / VENDOR / RIDER ENDPOINTS
  // =========================================================================

  @Post('v1/orders/:id/support-tickets')
  async createOrderTicket(
    @Param('id') orderId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; ticket: SupportTicketDto }> {
    const parsed = CreateSupportTicketSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid support ticket request',
        details: parsed.error.issues,
      });
    }

    const ticket = await this.supportService.createTicket({
      reporterUserId: user.id,
      orderId,
      category: parsed.data.category,
      priority: parsed.data.priority as any,
      description: parsed.data.description,
      attachmentKey: parsed.data.attachmentKey,
    });

    return { status: 'ok', ticket };
  }

  @Post('v1/support/tickets')
  async createGeneralTicket(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; ticket: SupportTicketDto }> {
    const parsed = CreateSupportTicketSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid support ticket request',
        details: parsed.error.issues,
      });
    }

    const ticket = await this.supportService.createTicket({
      reporterUserId: user.id,
      orderId: parsed.data.orderId,
      vendorId: parsed.data.vendorId,
      riderId: parsed.data.riderId,
      category: parsed.data.category,
      priority: parsed.data.priority as any,
      description: parsed.data.description,
      attachmentKey: parsed.data.attachmentKey,
    });

    return { status: 'ok', ticket };
  }

  @Get('v1/me/support-tickets')
  async getMyTickets(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; tickets: SupportTicketDto[] }> {
    const tickets = await this.supportService.listUserTickets(user);
    return { status: 'ok', tickets };
  }

  @Post('v1/support/tickets/:id/messages')
  async postUserMessage(
    @Param('id') ticketId: string,
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ status: string; message: SupportMessageDto }> {
    const parsed = CreateSupportMessageSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid message payload',
        details: parsed.error.issues,
      });
    }

    // Customers/vendors/riders can only create non-internal messages
    const message = await this.supportService.addMessage(
      ticketId,
      parsed.data.body,
      parsed.data.attachmentKey,
      false,
      user,
    );

    return { status: 'ok', message };
  }
}
