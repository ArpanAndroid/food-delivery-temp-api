import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Order } from '../../database/schemas';

@Injectable()
@WebSocketGateway({
  cors: { origin: true, credentials: true },
  namespace: '/realtime',
})
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        (client.handshake.auth?.token as string) ||
        client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) {
        client.disconnect(true);
        return;
      }
      const payload = await this.jwtService.verifyAsync<{ sub: string; roles: string[] }>(token, {
        secret: this.config.get<string>('jwt.accessSecret'),
      });
      client.data.user = payload;
      await client.join(`user:${payload.sub}`);
    } catch {
      client.disconnect(true);
    }
  }

  @SubscribeMessage('join.order')
  async joinOrder(@ConnectedSocket() client: Socket, @MessageBody() orderId: string) {
    if (!client.data.user) return { ok: false };
    await client.join(`order:${orderId}`);
    return { ok: true, room: `order:${orderId}` };
  }

  emitOrderUpdate(order: Order, event: string) {
    if (!this.server) return;
    const payload = {
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      updatedAt: new Date().toISOString(),
    };
    this.server.to(`order:${order._id.toString()}`).emit(event, payload);
    this.server.to(`user:${order.customerId.toString()}`).emit(event, payload);
    this.server.to(`restaurant:${order.restaurantId.toString()}`).emit(event, payload);
    if (order.deliveryPartnerId) {
      this.server.to(`user:${order.deliveryPartnerId.toString()}`).emit(event, payload);
    }
    this.logger.debug(`Emitted ${event} for ${order.orderNumber}`);
  }

  emitLocation(orderId: string, lat: number, lng: number) {
    if (!this.server) return;
    this.server.to(`order:${orderId}`).emit('delivery.location', {
      orderId,
      lat,
      lng,
      timestamp: new Date().toISOString(),
    });
  }
}
