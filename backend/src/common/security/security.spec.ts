import { BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { CaptchaService } from './captcha.service';
import { assertSafeImageBuffer } from './image-magic.util';
import { LoginGuardService } from './login-guard.service';

describe('LoginGuardService', () => {
  let service: LoginGuardService;
  let dingtalkAlert: { sendMarkdown: jest.Mock };

  beforeEach(() => {
    dingtalkAlert = { sendMarkdown: jest.fn().mockResolvedValue(true) };
    service = new LoginGuardService(dingtalkAlert as never);
  });

  it('locks an account for 15 minutes after 5 consecutive failures within the window', () => {
    const start = 1_700_000_000_000;

    for (let i = 0; i < 4; i += 1) {
      const res = service.recordFailure('admin', 'superadmin', start + i * 1000);
      expect(res.locked).toBe(false);
      expect(res.remainingAttempts).toBe(4 - i);
      expect(() =>
        service.assertNotLocked('admin', 'superadmin', start + i * 1000),
      ).not.toThrow();
    }

    const fifth = service.recordFailure('admin', 'superadmin', start + 5000);
    expect(fifth.locked).toBe(true);
    expect(fifth.remainingAttempts).toBe(0);
    expect(dingtalkAlert.sendMarkdown).toHaveBeenCalledTimes(1);

    try {
      service.assertNotLocked('admin', 'superadmin', start + 6000);
      fail('expected account to be locked');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // 15 分钟后自动解锁
    expect(() =>
      service.assertNotLocked(
        'admin',
        'superadmin',
        start + 5000 + LoginGuardService.LOCK_DURATION_MS + 1,
      ),
    ).not.toThrow();
  });

  it('clears failure count on successful login and isolates scopes', () => {
    const start = 1_700_000_000_000;
    service.recordFailure('technician', '13800138000', start);
    service.recordFailure('technician', '13800138000', start + 1000);
    service.recordSuccess('technician', '13800138000');

    const next = service.recordFailure('technician', '13800138000', start + 2000);
    expect(next.remainingAttempts).toBe(4);
    expect(() =>
      service.assertNotLocked('admin', '13800138000', start + 2000),
    ).not.toThrow();
  });

  it('triggers a DingTalk alert when >= 10 registrations occur within 5 minutes', () => {
    const start = 1_700_000_000_000;
    for (let i = 0; i < 9; i += 1) {
      const res = service.recordRegistration('直接注册', `1380013800${i}`, start + i * 1000);
      expect(res.alertTriggered).toBe(false);
    }
    const tenth = service.recordRegistration('直接注册', '13800138099', start + 10_000);
    expect(tenth.alertTriggered).toBe(true);
    expect(dingtalkAlert.sendMarkdown).toHaveBeenCalledTimes(1);
    expect(dingtalkAlert.sendMarkdown.mock.calls[0][0]).toContain('异常批量注册');
  });
});

describe('CaptchaService', () => {
  let service: CaptchaService;

  beforeEach(() => {
    service = new CaptchaService();
  });

  it('generates an SVG data URI and verifies matching code once (case-insensitive)', () => {
    const challenge = service.generate();
    expect(challenge.captchaId).toMatch(/^[0-9a-f]{32}$/);
    expect(challenge.svgDataUri).toMatch(/^data:image\/svg\+xml;base64,/);

    // 从 SVG 文本中解析生成的 4 位验证码
    const svg = Buffer.from(
      challenge.svgDataUri.replace('data:image/svg+xml;base64,', ''),
      'base64',
    ).toString('utf8');
    const code = Array.from(svg.matchAll(/<text[^>]*>([A-Z0-9])<\/text>/g))
      .map((m) => m[1])
      .join('');
    expect(code).toHaveLength(4);

    // 首次大小写不敏感校验通过
    expect(() =>
      service.verifyAndConsume(challenge.captchaId, code.toLowerCase()),
    ).not.toThrow();

    // 同一 captchaId 二次重放必须失败
    expect(() =>
      service.verifyAndConsume(challenge.captchaId, code),
    ).toThrow(BadRequestException);
  });

  it('invalidates the captcha immediately on wrong guess and rejects expired captchas', () => {
    const now = 1_700_000_000_000;
    const challenge = service.generate(now);
    const svg = Buffer.from(
      challenge.svgDataUri.replace('data:image/svg+xml;base64,', ''),
      'base64',
    ).toString('utf8');
    const code = Array.from(svg.matchAll(/<text[^>]*>([A-Z0-9])<\/text>/g))
      .map((m) => m[1])
      .join('');

    expect(() =>
      service.verifyAndConsume(challenge.captchaId, 'ZZZZ', now + 1000),
    ).toThrow(BadRequestException);
    // 错误尝试后即使再填正确答案也不能通过（一次性防穷举）
    expect(() =>
      service.verifyAndConsume(challenge.captchaId, code, now + 2000),
    ).toThrow(BadRequestException);

    // 过期校验
    const expired = service.generate(now);
    expect(() =>
      service.verifyAndConsume(
        expired.captchaId,
        'ABCD',
        now + CaptchaService.TTL_MS + 1,
      ),
    ).toThrow(BadRequestException);
  });
});

describe('assertSafeImageBuffer', () => {
  it('accepts valid JPEG, PNG, and WebP magic headers', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);

    expect(assertSafeImageBuffer(jpeg)).toBe('jpeg');
    expect(assertSafeImageBuffer(png)).toBe('png');
    expect(assertSafeImageBuffer(webp)).toBe('webp');
  });

  it('rejects disguised scripts, HTML, SVG, or truncated files', () => {
    expect(() => assertSafeImageBuffer(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toThrow(BadRequestException);
    expect(() => assertSafeImageBuffer(Buffer.from('#!/bin/sh\nrm -rf /'))).toThrow(BadRequestException);
    expect(() => assertSafeImageBuffer(Buffer.from([0xff, 0xd8, 0xff]))).toThrow(BadRequestException);
  });
});
