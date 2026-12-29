import jwt, { SignOptions } from 'jsonwebtoken';

export interface TokenPayload {
  id: string;
  accountType: 'user' | 'delivery_partner';
  role?: 'customer' | 'restaurant_owner' | 'admin';
}

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'dev_secret_change_in_production';
}

export function signToken(payload: TokenPayload): string {
  const options: SignOptions = {
    expiresIn: (process.env.JWT_EXPIRES_IN as SignOptions['expiresIn']) || '7d',
  };
  return jwt.sign(payload, getJwtSecret(), options);
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, getJwtSecret()) as TokenPayload;
}
