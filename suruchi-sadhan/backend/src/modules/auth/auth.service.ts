import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotImplementedException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import { UserRole, UserStatus } from '../../common/enums/domain.enums';
import { normalizePhone } from '../../common/utils/helpers';
import { CustomerProfile, RefreshToken, User } from '../../database/schemas';
import { LoginDto, RegisterDto } from './dto/auth.dto';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(CustomerProfile.name) private readonly profileModel: Model<CustomerProfile>,
    @InjectModel(RefreshToken.name) private readonly refreshModel: Model<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  private async issueTokens(user: User, userAgent?: string, replacedTokenId?: string) {
    const accessJti = randomUUID();
    const tokenId = randomUUID();
    const basePayload = {
      sub: user._id.toString(),
      phone: user.phone,
      email: user.email,
      roles: user.roles,
    };

    const accessExpiresIn = this.config.get<string>('jwt.accessExpiresIn') || '15m';
    const accessToken = await this.jwtService.signAsync(
      { ...basePayload, jti: accessJti, type: 'access' },
      {
        secret: this.config.get<string>('jwt.accessSecret'),
        expiresIn: accessExpiresIn,
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      { ...basePayload, tokenId, jti: tokenId, type: 'refresh' },
      {
        secret: this.config.get<string>('jwt.refreshSecret'),
        expiresIn: this.config.get<string>('jwt.refreshExpiresIn') || '30d',
      },
    );

    const accessDecoded = this.jwtService.decode(accessToken) as { exp?: number; iat?: number } | null;
    const expiresInSeconds =
      accessDecoded?.exp && accessDecoded?.iat ? accessDecoded.exp - accessDecoded.iat : 900;

    const decoded = this.jwtService.decode(refreshToken) as { exp?: number } | null;
    const expiresAt = decoded?.exp
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await this.refreshModel.create({
      userId: user._id,
      tokenId,
      tokenHash: sha256(refreshToken),
      expiresAt,
      userAgent: userAgent || null,
    });

    if (replacedTokenId) {
      await this.refreshModel.updateOne(
        { tokenId: replacedTokenId },
        { $set: { revokedAt: new Date(), replacedByTokenId: tokenId } },
      );
    }

    return {
      tokenType: 'Bearer',
      accessToken,
      accessTokenId: accessJti,
      refreshToken,
      expiresIn: accessExpiresIn,
      expiresInSeconds,
      user: {
        id: user._id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        roles: user.roles,
        status: user.status,
        phoneVerified: user.phoneVerified,
      },
    };
  }

  async register(dto: RegisterDto, userAgent?: string) {
    const phone = normalizePhone(dto.phone);
    const email = dto.email ? dto.email.toLowerCase().trim() : null;

    const existingPhone = await this.userModel.findOne({ phone });
    if (existingPhone) throw new ConflictException('Phone number is already registered');

    if (email) {
      const existingEmail = await this.userModel.findOne({ email });
      if (existingEmail) throw new ConflictException('Email is already registered');
    }

    const allowedSelfRoles = [
      UserRole.CUSTOMER,
      UserRole.RESTAURANT_OWNER,
      UserRole.DELIVERY_PARTNER,
    ];
    const role = dto.role && allowedSelfRoles.includes(dto.role) ? dto.role : UserRole.CUSTOMER;
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.userModel.create({
      name: dto.name.trim(),
      phone,
      email,
      passwordHash,
      roles: [role],
      status: UserStatus.ACTIVE,
      phoneVerified: false,
    });

    if (role === UserRole.CUSTOMER) {
      await this.profileModel.create({ userId: user._id });
    }

    return this.issueTokens(user, userAgent);
  }

  async login(dto: LoginDto, userAgent?: string) {
    const raw = dto.identifier.trim();
    const isEmail = raw.includes('@');
    const query = isEmail ? { email: raw.toLowerCase() } : { phone: normalizePhone(raw) };

    const user = await this.userModel.findOne(query).select('+passwordHash');
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is suspended or deleted');
    }

    return this.issueTokens(user, userAgent);
  }

  async refresh(refreshToken: string, userAgent?: string) {
    let decoded: { sub: string; tokenId: string };
    try {
      decoded = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const stored = await this.refreshModel.findOne({ tokenId: decoded.tokenId });
    if (!stored || stored.revokedAt || stored.tokenHash !== sha256(refreshToken)) {
      // Reuse detection: revoke all sessions if a revoked token is presented
      if (stored?.revokedAt) {
        await this.refreshModel.updateMany(
          { userId: new Types.ObjectId(decoded.sub), revokedAt: null },
          { $set: { revokedAt: new Date() } },
        );
      }
      throw new UnauthorizedException('Refresh token revoked or invalid');
    }

    const user = await this.userModel.findById(decoded.sub);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('User not found or suspended');
    }

    return this.issueTokens(user, userAgent, stored.tokenId);
  }

  async logout(refreshToken: string) {
    try {
      const decoded = await this.jwtService.verifyAsync<{ tokenId: string }>(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
      await this.refreshModel.updateOne(
        { tokenId: decoded.tokenId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    } catch {
      // Idempotent logout
    }
    return { message: 'Logged out successfully' };
  }

  async sendOtp(phone: string) {
    // Wire up SMS/OTP provider (MSG91 / Twilio / Firebase) before production launch.
    // Never hardcode OTPs in production.
    throw new NotImplementedException(
      `OTP provider not configured yet for ${normalizePhone(phone)}. Use /auth/register and /auth/login until SMS provider is connected.`,
    );
  }

  async verifyOtp(_phone: string, _otp: string) {
    throw new NotImplementedException('OTP verification provider not configured yet');
  }

  async getMe(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) throw new UnauthorizedException('User not found');
    return { user };
  }
}
