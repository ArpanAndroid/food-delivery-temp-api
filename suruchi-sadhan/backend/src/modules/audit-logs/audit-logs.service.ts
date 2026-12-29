import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog } from '../../database/schemas';

@Injectable()
export class AuditLogsService {
  constructor(@InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLog>) {}

  async record(params: {
    actorId: string;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string;
    reason?: string;
    metadata?: Record<string, unknown>;
  }): Promise<AuditLog> {
    return this.auditModel.create({
      actorId: new Types.ObjectId(params.actorId),
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      reason: params.reason || '',
      metadata: params.metadata || {},
    });
  }

  async list(page = 1, limit = 50, action?: string) {
    const filter: Record<string, unknown> = {};
    if (action) filter.action = action;
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.auditModel
        .find(filter)
        .populate('actorId', 'name phone email roles')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      this.auditModel.countDocuments(filter),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
