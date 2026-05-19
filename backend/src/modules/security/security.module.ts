import { Module, Injectable, Controller, Get, NestMiddleware, MiddlewareConsumer, UseGuards } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { OnEvent } from '@nestjs/event-emitter';
import { AuditLog, AuditLogSchema } from '../../schemas/audit-log.schema';
import { JwtAuthGuard, CurrentUser, Roles } from '../../common/auth.guard';
import { UserRole } from '../../common/enums';
import { Request, Response, NextFunction } from 'express';
import { randomUUID, createHash } from 'crypto';

@Injectable()
export class AuditService {
  constructor(@InjectModel('AuditLog') private logs: Model<any>) {}
  async write(entry: { action: string; user_id?: string; role?: string; ip?: string; user_agent?: string; resource_kind?: string; resource_id?: string; details?: any; severity?: 'info' | 'warn' | 'critical'; correlation_id?: string }) {
    try { await this.logs.create(entry); } catch {}
  }
  async query(filter: any = {}, limit = 100) { return this.logs.find(filter).sort({ createdAt: -1 }).limit(Math.min(limit, 500)).lean(); }

  // Event-driven audit capture
  @OnEvent('auth.login_failed') async onLoginFailed(p: any) { await this.write({ action: 'login_failed', ip: p.ip, user_agent: p.user_agent, details: { phone: hashTail(p.phone) }, severity: 'warn' }); }
  @OnEvent('payment.refund') async onRefund(p: any) { await this.write({ action: 'payment_refund', user_id: p.actor_id, resource_kind: 'transaction', resource_id: p.transaction_id, details: { amount: p.amount }, severity: 'warn' }); }
  @OnEvent('admin.force_cancel') async onForceCancel(p: any) { await this.write({ action: 'admin_force_cancel', user_id: p.actor_id, role: 'admin', resource_kind: p.kind, resource_id: p.id, severity: 'critical' }); }
  @OnEvent('upload.rejected') async onUploadRejected(p: any) { await this.write({ action: 'upload_rejected', user_id: p.user_id, ip: p.ip, details: { reason: p.reason, mime: p.mime, size: p.size }, severity: 'warn' }); }
}
function hashTail(s?: string) { if (!s) return null; return createHash('sha256').update(s).digest('hex').slice(0, 12); }

/** Tracing + Correlation-ID + slow-request middleware. */
@Injectable()
export class TracingMiddleware implements NestMiddleware {
  use(req: Request & { correlation_id?: string }, res: Response, next: NextFunction) {
    const id = (req.headers['x-correlation-id'] as string) || randomUUID();
    req.correlation_id = id;
    res.setHeader('x-correlation-id', id);
    const start = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - start;
      if (ms > 1500 || res.statusCode >= 500) {
        // eslint-disable-next-line no-console
        console.warn(`[slow_or_err] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms cid=${id}`);
      }
    });
    next();
  }
}

/** Minimal helmet-style header hardening WITHOUT adding the helmet dependency. */
@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    next();
  }
}

@Controller('security/audit')
@UseGuards(JwtAuthGuard)
@Roles(UserRole.ADMIN)
export class AuditController {
  constructor(private svc: AuditService) {}
  @Get('recent') recent() { return this.svc.query({}, 200); }
  @Get('critical') critical() { return this.svc.query({ severity: 'critical' }, 100); }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: 'AuditLog', schema: AuditLogSchema }])],
  controllers: [AuditController],
  providers: [AuditService, TracingMiddleware, SecurityHeadersMiddleware],
  exports: [AuditService, TracingMiddleware, SecurityHeadersMiddleware],
})
export class SecurityModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TracingMiddleware, SecurityHeadersMiddleware).forRoutes('*');
  }
}
