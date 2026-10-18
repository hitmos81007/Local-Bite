import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { OrdersService } from './orders.service';
import { FirebaseAuthGuard } from '../auth/guards/firebase-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@Controller('v1/orders')
@UseGuards(FirebaseAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async getOrders(
    @Req() req: any,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ordersService.getOrders(req.user.id, {
      status,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get(':orderId')
  async getOrderDetails(
    @Req() req: any,
    @Param('orderId') orderId: string,
  ) {
    return this.ordersService.getOrderDetails(req.user.id, orderId);
  }

  @Get(':orderId/status')
  async getOrderStatus(
    @Req() req: any,
    @Param('orderId') orderId: string,
  ) {
    return this.ordersService.getOrderStatus(req.user.id, orderId);
  }
}
