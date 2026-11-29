import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuditLogData {
  action: string;
  actorUserId?: string;
  entityType?: string;
  entityId?: string;
  message?: string;
  ip?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  /** Snapshot of entity before update/delete (sanitized) */
  beforeState?: Record<string, unknown>;
  /** Snapshot after create/update */
  afterState?: Record<string, unknown>;
  /** Array of field names changed (for UPDATE) */
  changedFields?: string[];
  /** Sanitized request body (exclude passwords, tokens) */
  requestSummary?: Record<string, unknown>;
  /** For scoped queries */
  workspaceId?: string;
  /** When action relates to a project */
  projectId?: string;
  /** Correlation ID from request header */
  requestId?: string;
  /** Time from request start to response (ms) */
  requestDurationMs?: number;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  log(data: AuditLogData) {
    const metadata: Record<string, unknown> = {
      ...(data.metadata ?? {}),
    };
    if (data.beforeState != null) metadata.beforeState = data.beforeState;
    if (data.afterState != null) metadata.afterState = data.afterState;
    if (data.changedFields?.length) metadata.changedFields = data.changedFields;
    if (data.requestSummary != null)
      metadata.requestSummary = data.requestSummary;
    if (data.workspaceId != null) metadata.workspaceId = data.workspaceId;
    if (data.projectId != null) metadata.projectId = data.projectId;
    if (data.requestId != null) metadata.requestId = data.requestId;
    if (data.requestDurationMs != null)
      metadata.requestDurationMs = data.requestDurationMs;

    return this.prisma.client.auditLog.create({
      data: {
        action: data.action as never,
        actorUserId: data.actorUserId,
        entityType: data.entityType,
        entityId: data.entityId,
        message: data.message,
        ip: data.ip,
        userAgent: data.userAgent,
        metadata:
          Object.keys(metadata).length > 0 ? (metadata as object) : undefined,
      },
    });
  }
}
