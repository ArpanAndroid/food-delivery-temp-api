import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { PassportStrategy } from '@nestjs/passport';
import { Model } from 'mongoose';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser } from '../../common/decorators/auth.decorators';
import { UserStatus } from '../../common/enums/domain.enums';
import { User } from '../../database/schemas';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('jwt.accessSecret'),
    });
  }

  async validate(payload: AuthUser): Promise<AuthUser> {
    if (payload.type !== 'access') {
      throw new UnauthorizedException('Access token required');
    }
    const user = await this.userModel.findById(payload.sub).select('phone email roles status');
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('User not found or suspended');
    }
    return {
      sub: user._id.toString(),
      phone: user.phone,
      email: user.email,
      roles: user.roles,
      jti: payload.jti,
      type: payload.type,
    };
  }
}
