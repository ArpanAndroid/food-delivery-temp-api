import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { Connection } from 'mongoose';
import { Public } from '../../common/decorators/auth.decorators';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Public()
  @Get()
  check() {
    const dbState = this.connection.readyState === 1 ? 'connected' : 'disconnected';
    return {
      status: dbState === 'connected' ? 'ok' : 'degraded',
      service: 'suruchi-sadhan-backend',
      database: dbState,
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}
