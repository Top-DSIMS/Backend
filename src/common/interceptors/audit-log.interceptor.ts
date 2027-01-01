import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import type { RequestWithUser } from '../../auth/better-auth.guard';
import { getCorrelationId } from '../../logger/async-context';
import { AuditService } from '../../modules/audit/audit.service';

export const AUDIT_ACTION_KEY = 'auditAction';
export const AUDIT_META_KEY = 'auditMeta';

/** Lower-cased keys to exclude when capturing request body for requestSummary */
const SENSITIVE_KEYS = new Set([
  'password',
  'passwordconfirm',
  'currentpassword',
  'newpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'fcmtoken',
  'secret',
  'twofactorsecret',
  'code',
  'otp',
]);

export interface AuditMeta {
  action: string;
  resourceIdParam?: string;
  entityType?: string;
  includeBody?: boolean;
  workspaceIdParam?: string;
  projectIdParam?: string;
}

function normalizeMeta(actionOrMeta: string | AuditMeta): AuditMeta {
  return typeof actionOrMeta === 'string'
    ? { action: actionOrMeta }
    : actionOrMeta;
}

function sanitizeForAudit(obj: unknown): Record<string, unknown> | undefined {
  if (obj == null || typeof obj !== 'object') return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) continue;
    if (
      v != null &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      !(v instanceof Date)
    ) {
      out[k] = sanitizeForAudit(v) ?? '[object]';
    } else {
      out[k] = v;
    }
  }
  return out;
}

export const Audit =
  (actionOrMeta: string | AuditMeta) =>
  (target: object, key: string | symbol, descriptor: PropertyDescriptor) => {
    const meta = normalizeMeta(actionOrMeta);
    Reflect.defineMetadata(AUDIT_ACTION_KEY, meta.action, descriptor.value);
    Reflect.defineMetadata(AUDIT_META_KEY, meta, descriptor.value);
    return descriptor;
  };

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly auditService: AuditService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const action = this.reflector.get<string>(
      AUDIT_ACTION_KEY,
      context.getHandler(),
    );
    if (!action) return next.handle();

    const meta = this.reflector.get<AuditMeta | undefined>(
      AUDIT_META_KEY,
      context.getHandler(),
    );
    type AuditRequest = RequestWithUser & {
      params?: Record<string, string>;
      body?: unknown;
      _auditStartTime?: number;
    };
    const request = context.switchToHttp().getRequest<AuditRequest>();
    const userId = request.user?.id;
    const ip =
      (request as { ip?: string }).ip ??
      (request.headers['x-forwarded-for'] as string | undefined);
    const userAgent = request.headers['user-agent'] as string | undefined;
    const resourceId =
      meta?.resourceIdParam && request.params?.[meta.resourceIdParam]
        ? request.params[meta.resourceIdParam]
        : undefined;
    const entityType = meta?.entityType;
    const entityId = resourceId;
    const requestStartTime = request._auditStartTime;
    const correlationId = getCorrelationId();

    return next.handle().pipe(
      tap(() => {
        const metadata: Record<string, unknown> = {};
        if (requestStartTime != null) {
          metadata.requestDurationMs = Date.now() - requestStartTime;
        }
        if (correlationId) metadata.requestId = correlationId;
        if (meta?.includeBody && request.body != null) {
          const summary = sanitizeForAudit(request.body);
          if (summary) metadata.requestSummary = summary;
        }
        const workspaceId =
          meta?.workspaceIdParam && request.params?.[meta.workspaceIdParam]
            ? request.params[meta.workspaceIdParam]
            : undefined;
        const projectId =
          meta?.projectIdParam && request.params?.[meta.projectIdParam]
            ? request.params[meta.projectIdParam]
            : undefined;
        if (workspaceId) metadata.workspaceId = workspaceId;
        if (projectId) metadata.projectId = projectId;

        this.auditService
          .log({
            action,
            actorUserId: userId,
            entityType,
            entityId,
            ip,
            userAgent,
            message: `${action} by user ${userId ?? 'anonymous'}${entityId ? ` on ${entityType ?? 'resource'} ${entityId}` : ''}`,
            metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
          })
          .catch(() => {
            // Audit log failures should never break the response
          });
      }),
    );
  }
}
