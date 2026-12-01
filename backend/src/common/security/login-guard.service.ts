import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { DingtalkAlertService } from '../../notifications/dingtalk-alert.service';

export type LoginGuardScope = 'admin' | 'technician' | 'client';

interface AttemptRecord {
  failures: number;
  firstFailureAt: number;
  lockedUntil: number;
}

@Injectable()
export class LoginGuardService {
  private readonly logger = new Logger(LoginGuardService.name);

  static readonly MAX_FAILURES = 5;
  static readonly FAILURE_WINDOW_MS = 15 * 60 * 1000;
  static readonly LOCK_DURATION_MS = 15 * 60 * 1000;
  static readonly REGISTRATION_WINDOW_MS = 5 * 60 * 1000;
  static readonly REGISTRATION_ALERT_THRESHOLD = 10;
  private static readonly MAX_TRACKED_ACCOUNTS = 10_000;
  private static readonly ALERT_COOLDOWN_MS = 10 * 60 * 1000;

  private readonly attempts = new Map<string, AttemptRecord>();
  private readonly recentRegistrations: number[] = [];
  private readonly lastAlertAt = new Map<string, number>();

  constructor(
    @Optional()
    private readonly dingtalkAlert?: DingtalkAlertService,
  ) {}

  private buildKey(scope: LoginGuardScope, identifier: string): string {
    return `${scope}:${identifier.trim().toLowerCase()}`;
  }

  private maskIdentifier(scope: LoginGuardScope, identifier: string): string {
    const clean = identifier.trim();
    if (scope !== 'admin' && /^(\+86)?1\d{10}$/.test(clean)) {
      return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
    }
    return clean;
  }

  private pruneIfNeeded(now: number): void {
    if (this.attempts.size < LoginGuardService.MAX_TRACKED_ACCOUNTS) {
      return;
    }
    for (const [key, rec] of this.attempts.entries()) {
      const lockExpired = rec.lockedUntil <= now;
      const windowExpired =
        now - rec.firstFailureAt > LoginGuardService.FAILURE_WINDOW_MS;
      if (lockExpired && windowExpired) {
        this.attempts.delete(key);
      }
    }
    if (this.attempts.size >= LoginGuardService.MAX_TRACKED_ACCOUNTS) {
      this.attempts.clear();
    }
  }

  private shouldSendAlert(dedupeKey: string, now: number): boolean {
    const prev = this.lastAlertAt.get(dedupeKey) ?? 0;
    if (now - prev < LoginGuardService.ALERT_COOLDOWN_MS) {
      return false;
    }
    this.lastAlertAt.set(dedupeKey, now);
    if (this.lastAlertAt.size > 500) {
      this.lastAlertAt.clear();
    }
    return true;
  }

  /**
   * 登录前检查该账号是否处于锁定状态（与 IP 无关，防御代理池/AI 慢速撞库）。
   */
  assertNotLocked(
    scope: LoginGuardScope,
    identifier: string,
    now = Date.now(),
  ): void {
    const key = this.buildKey(scope, identifier);
    const rec = this.attempts.get(key);
    if (!rec) return;

    if (rec.lockedUntil > now) {
      const remainingMinutes = Math.max(
        1,
        Math.ceil((rec.lockedUntil - now) / 60_000),
      );
      throw new HttpException(
        `登录失败次数过多，该账号已临时锁定，请 ${remainingMinutes} 分钟后重试`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (now - rec.firstFailureAt > LoginGuardService.FAILURE_WINDOW_MS) {
      this.attempts.delete(key);
    }
  }

  /**
   * 记录一次账号登录失败；在窗口内累计满阈值则锁定账号并触发安全告警。
   */
  recordFailure(
    scope: LoginGuardScope,
    identifier: string,
    now = Date.now(),
  ): { locked: boolean; remainingAttempts: number; retryAfterSeconds: number } {
    this.pruneIfNeeded(now);
    const key = this.buildKey(scope, identifier);
    const existing = this.attempts.get(key);

    let rec: AttemptRecord;
    if (
      !existing ||
      (existing.lockedUntil <= now &&
        now - existing.firstFailureAt > LoginGuardService.FAILURE_WINDOW_MS)
    ) {
      rec = { failures: 1, firstFailureAt: now, lockedUntil: 0 };
    } else {
      rec = { ...existing, failures: existing.failures + 1 };
    }

    let locked = false;
    let retryAfterSeconds = 0;

    if (rec.failures >= LoginGuardService.MAX_FAILURES) {
      rec.lockedUntil = now + LoginGuardService.LOCK_DURATION_MS;
      locked = true;
      retryAfterSeconds = Math.ceil(LoginGuardService.LOCK_DURATION_MS / 1000);
      this.emitLockoutAlert(scope, identifier, rec.failures, now);
    }

    this.attempts.set(key, rec);

    return {
      locked,
      remainingAttempts: Math.max(
        0,
        LoginGuardService.MAX_FAILURES - rec.failures,
      ),
      retryAfterSeconds,
    };
  }

  /**
   * 登录成功后清除该账号的失败计数。
   */
  recordSuccess(scope: LoginGuardScope, identifier: string): void {
    this.attempts.delete(this.buildKey(scope, identifier));
  }

  /**
   * 记录新注册事件，检测 5 分钟内异常批量注册并发送安全告警。
   */
  recordRegistration(
    source: string,
    phone: string,
    now = Date.now(),
  ): { alertTriggered: boolean; recentCount: number } {
    const cutoff = now - LoginGuardService.REGISTRATION_WINDOW_MS;
    while (
      this.recentRegistrations.length > 0 &&
      this.recentRegistrations[0] < cutoff
    ) {
      this.recentRegistrations.shift();
    }
    this.recentRegistrations.push(now);

    const recentCount = this.recentRegistrations.length;
    if (
      recentCount >= LoginGuardService.REGISTRATION_ALERT_THRESHOLD &&
      this.shouldSendAlert('reg-flood', now)
    ) {
      const masked = this.maskIdentifier('technician', phone);
      const timeStr = new Date(now).toLocaleString('zh-CN', {
        timeZone: 'Asia/Shanghai',
      });
      this.logger.warn(
        `检测到异常批量注册：5 分钟内累计 ${recentCount} 次（最近来源：${source}）`,
      );
      void this.dingtalkAlert
        ?.sendMarkdown(
          'OnlyNail 安全告警：异常批量注册',
          [
            '### 🛡️ OnlyNail 安全告警：异常批量注册',
            `• **触发原因**：5 分钟内新注册账号达到 **${recentCount}** 个（阈值 ${LoginGuardService.REGISTRATION_ALERT_THRESHOLD}）`,
            `• **最近注册来源**：${source}`,
            `• **最近手机号**：${masked}`,
            `• **触发时间**：${timeStr}`,
            '',
            '*请及时核查是否存在自动化脚本刷库，并在必要时于 Nginx/防火墙层临时收紧限流。*',
          ].join('\n'),
        )
        .catch(() => {});
      return { alertTriggered: true, recentCount };
    }

    return { alertTriggered: false, recentCount };
  }

  private emitLockoutAlert(
    scope: LoginGuardScope,
    identifier: string,
    failures: number,
    now: number,
  ): void {
    const key = `lockout:${this.buildKey(scope, identifier)}`;
    if (!this.shouldSendAlert(key, now)) {
      return;
    }
    const roleLabel =
      scope === 'admin'
        ? '超管后台账号'
        : scope === 'technician'
          ? '美甲师后台账号'
          : '客户账号';
    const masked = this.maskIdentifier(scope, identifier);
    const lockMinutes = Math.round(LoginGuardService.LOCK_DURATION_MS / 60_000);
    const timeStr = new Date(now).toLocaleString('zh-CN', {
      timeZone: 'Asia/Shanghai',
    });

    this.logger.warn(
      `账号已触发暴力破解保护锁定：${roleLabel} ${masked}（连续失败 ${failures} 次）`,
    );

    void this.dingtalkAlert
      ?.sendMarkdown(
        `OnlyNail 安全告警：${roleLabel}登录锁定`,
        [
          `### 🛡️ OnlyNail 安全告警：疑似暴力破解`,
          `• **受保护目标**：${roleLabel}`,
          `• **目标账号**：\`${masked}\``,
          `• **失败次数**：15 分钟内累计失败 **${failures}** 次`,
          `• **自动处置**：已临时锁定该账号 **${lockMinutes} 分钟**（跨 IP 生效）`,
          `• **触发时间**：${timeStr}`,
        ].join('\n'),
      )
      .catch(() => {});
  }
}
