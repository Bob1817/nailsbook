import { configureLaunchTechnicianId, resetLaunchTechnicianIdConfiguration } from '../common/miniprogram-launch-mode';
import { WechatAuthService } from './wechat-auth.service';

describe('WechatAuthService', () => {
  const config = {
    get: jest.fn(
      (key: string) =>
        ({
          WECHAT_MINIPROGRAM_APP_ID: 'wx-test',
          WECHAT_MINIPROGRAM_APP_SECRET: 'secret',
        })[key],
    ),
  };
  const jwt = {
    sign: jest.fn().mockReturnValue('wechat-session-token'),
    verify: jest.fn().mockReturnValue({
      appId: 'wx-test',
      openId: 'openid-1',
      tokenType: 'wechat-session',
    }),
  };
  let prisma: any;
  let clientAuth: any;
  let technicianAuth: any;
  const platformConfig = {
    getLoginCredentials: jest.fn().mockResolvedValue({
      appId: 'wx-test',
      appSecret: 'secret',
    }),
  };
  let service: WechatAuthService;

  beforeEach(() => {
    configureLaunchTechnicianId(7);
    prisma = {
      wechatIdentity: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        upsert: jest.fn(),
        create: jest.fn(),
      },
      clientUser: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      technician: { findUnique: jest.fn(), findFirst: jest.fn() },
      nailWork: { findFirst: jest.fn().mockResolvedValue({ id: 9, techId: 7 }) },
      conversionEvent: { upsert: jest.fn() },
    };
    prisma.clientUser.findFirst.mockImplementation((args: any) =>
      prisma.clientUser.findUnique(args),
    );
    prisma.technician.findFirst.mockImplementation((args: any) =>
      prisma.technician.findUnique(args),
    );
    clientAuth = {
      loginAsClientForTechnician: jest.fn(),
      loginByWechat: jest.fn().mockResolvedValue({ accessToken: 'client-jwt' }),
      registerByInvite: jest.fn(),
      createPasswordSetupToken: jest.fn().mockReturnValue('setup-token'),
      resetPasswordByPhoneOwnership: jest.fn().mockResolvedValue({ success: true }),
    };
    technicianAuth = {
      loginByWechat: jest.fn().mockResolvedValue({
        accessToken: 'technician-jwt',
        technician: { id: 55 },
      }),
      register: jest.fn(),
      resetPasswordByPhoneOwnership: jest.fn().mockResolvedValue({ success: true }),
      setInitialPasswordByPhoneOwnership: jest
        .fn()
        .mockResolvedValue({ accessToken: 'tech-jwt' }),
    };
    service = new WechatAuthService(
      config as never,
      jwt as never,
      prisma,
      clientAuth,
      technicianAuth,
      platformConfig as never,
    );
  });

  afterEach(() => { jest.restoreAllMocks(); resetLaunchTechnicianIdConfiguration(); });

  describe('unified WeChat login role resolution', () => {
    beforeEach(() => {
      jest.spyOn(service as any, 'exchangePhoneCode').mockResolvedValue('15267003169');
      prisma.clientUser.findUnique.mockResolvedValue(null);
      prisma.technician.findUnique.mockResolvedValue({ id: 55 });
    });

    it('logs an existing technician directly into the technician account', async () => {
      await expect(service.completeClient({ wechatSessionToken: 'session', phoneCode: 'phone-code' }))
        .resolves.toMatchObject({
          authenticated: true,
          role: 'technician',
          accessToken: 'technician-jwt',
          roles: ['technician'],
        });
      expect(technicianAuth.loginByWechat).toHaveBeenCalledWith(55);
      expect(prisma.wechatIdentity.upsert).toHaveBeenCalledWith(expect.objectContaining({
        create: expect.objectContaining({ technicianId: 55 }),
      }));
      expect(clientAuth.loginAsClientForTechnician).not.toHaveBeenCalled();
    });

    it('prompts technician-to-client conversion when client invitation context is present on a technician phone', async () => {
      clientAuth.validateQuickBookingInvite = jest.fn().mockRejectedValue(new Error('预约邀请已失效'));
      await expect(service.completeClient({
        wechatSessionToken: 'session',
        phoneCode: 'phone-code',
        inviteCode: 'EXPIRED1',
        quickBookingTechId: 7,
      })).resolves.toMatchObject({
        authenticated: false,
        needsTechnicianConversion: true,
        phone: '15267003169',
      });
      expect(clientAuth.validateQuickBookingInvite).not.toHaveBeenCalled();
    });

    it('propagates disabled-account rejection without linking a WeChat identity', async () => {
      technicianAuth.loginByWechat.mockRejectedValue(
        new Error('美甲师账号不存在或已被禁用'),
      );
      await expect(service.completeClient({ wechatSessionToken: 'session', phoneCode: 'phone-code' }))
        .rejects.toThrow('美甲师账号不存在或已被禁用');
      expect(prisma.wechatIdentity.upsert).not.toHaveBeenCalled();
    });

    it('does not issue a session when phone authorization fails', async () => {
      jest.spyOn(service as any, 'exchangePhoneCode').mockRejectedValue(new Error('手机号授权失败'));
      await expect(service.completeClient({ wechatSessionToken: 'session', phoneCode: 'invalid' }))
        .rejects.toThrow('手机号授权失败');
      expect(technicianAuth.loginByWechat).not.toHaveBeenCalled();
    });

    it('preserves the existing WeChat identity conflict check', async () => {
      prisma.wechatIdentity.findUnique.mockResolvedValue({ clientUserId: 92 });
      prisma.clientUser.findFirst.mockImplementation((args: any) => {
        if (args?.where?.id === 92) return Promise.resolve({ id: 92, status: 'active' });
        return Promise.resolve(null);
      });
      await expect(service.completeClient({ wechatSessionToken: 'session', phoneCode: 'phone-code' }))
        .rejects.toThrow('该微信已绑定其他账号');
      expect(prisma.wechatIdentity.upsert).not.toHaveBeenCalled();
    });

    it('allows linking technician when previous bound client account is deleted', async () => {
      prisma.wechatIdentity.findUnique.mockResolvedValue({ clientUserId: 92 });
      prisma.clientUser.findFirst.mockResolvedValue(null);
      await expect(service.completeClient({ wechatSessionToken: 'session', phoneCode: 'phone-code' }))
        .resolves.toMatchObject({ role: 'technician' });
      expect(prisma.wechatIdentity.upsert).toHaveBeenCalled();
    });
  });

  it('returns a short-lived binding token for an unknown OpenID', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ openid: 'openid-1' }),
    }) as never;
    prisma.wechatIdentity.findUnique.mockResolvedValue(null);

    await expect(service.login('wx-code', 'client')).resolves.toMatchObject({
      authenticated: false,
      requiresBinding: true,
      roles: [],
      wechatSessionToken: 'wechat-session-token',
    });
  });

  it('issues the existing client session when OpenID is linked', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ openid: 'openid-1' }),
    }) as never;
    prisma.wechatIdentity.findUnique.mockResolvedValue({
      clientUserId: 9,
      technicianId: null,
    });

    await expect(service.login('wx-code', 'client')).resolves.toMatchObject({
      authenticated: true,
      role: 'client',
      accessToken: 'client-jwt',
    });
    expect(clientAuth.loginByWechat).toHaveBeenCalledWith(9);
  });

  it('links a verified phone to an existing client with password → direct login', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({ access_token: 'access', expires_in: 7200 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            errcode: 0,
            phone_info: { purePhoneNumber: '13800138000' },
          }),
      }) as never;
    prisma.clientUser.findUnique.mockResolvedValue({
      id: 5,
      phone: '13800138000',
      passwordHash: '$2b$10$hashedpassword', // 已设置密码
    });
    prisma.wechatIdentity.findUnique.mockResolvedValue(null);
    prisma.wechatIdentity.findFirst.mockResolvedValue(null);
    prisma.wechatIdentity.upsert.mockResolvedValue({});

    clientAuth.bindQuickBookingInvite = jest.fn();
    await expect(
      service.completeClient({
        wechatSessionToken: 'session',
        phoneCode: 'phone-code',
        shareWorkId: 9, inviteCode: 'INVITE7', quickBookingTechId: 7,
      }),
    ).resolves.toMatchObject({ authenticated: true, role: 'client' });
    expect(clientAuth.bindQuickBookingInvite).not.toHaveBeenCalled();
    expect(prisma.conversionEvent.upsert).not.toHaveBeenCalled();
    expect(prisma.wechatIdentity.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ clientUserId: 5 }),
      }),
    );
  });

  it('logs an existing WeChat client in even when no backup password is set', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({ access_token: 'access', expires_in: 7200 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            errcode: 0,
            phone_info: { purePhoneNumber: '13800138000' },
          }),
      }) as never;
    prisma.clientUser.findUnique.mockResolvedValue({
      id: 5,
      phone: '13800138000',
      passwordHash: '', // 未设置密码
    });
    prisma.wechatIdentity.findUnique.mockResolvedValue(null);
    prisma.wechatIdentity.findFirst.mockResolvedValue(null);
    prisma.wechatIdentity.upsert.mockResolvedValue({});

    await expect(
      service.completeClient({
        wechatSessionToken: 'session',
        phoneCode: 'phone-code',
      }),
    ).resolves.toMatchObject({
      authenticated: true,
      role: 'client',
      accessToken: 'client-jwt',
    });
    expect(clientAuth.createPasswordSetupToken).not.toHaveBeenCalled();
  });

  it('rejects a new client without a technician invitation', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({ access_token: 'access', expires_in: 7200 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            errcode: 0,
            phone_info: { purePhoneNumber: '13900139000' },
          }),
      }) as never;
    prisma.clientUser.findUnique.mockResolvedValue(null);
    await expect(
      service.completeClient({
        wechatSessionToken: 'session',
        phoneCode: 'phone-code',
        shareWorkId: 9,
      }),
    ).resolves.toMatchObject({
      authenticated: false,
      needsRegistration: true,
      registrationToken: expect.any(String),
      phone: '13900139000',
    });
    expect(prisma.clientUser.create).not.toHaveBeenCalled();
  });

  it('completeTechnician registers new technician directly via registrationToken with random password and logs in', async () => {
    jest.spyOn(service, 'verifySessionToken').mockResolvedValue({ appId: 'wx-test', openId: 'openid-1' });
    jwt.verify.mockReturnValueOnce({
      tokenType: 'wechat-tech-register',
      phone: '13900139000',
      openId: 'openid-1',
    });
    technicianAuth.register = jest.fn().mockResolvedValue({ technician: { id: 88 } });
    prisma.technician.findUnique.mockResolvedValueOnce(null).mockResolvedValue({
      id: 88,
      phone: '13900139000',
      status: 'active',
    });

    await expect(
      service.completeTechnician({
        wechatSessionToken: 'session',
        registrationToken: 'reg-token',
      }),
    ).resolves.toMatchObject({
      authenticated: true,
      role: 'technician',
      accessToken: 'technician-jwt',
    });

    expect(technicianAuth.register).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '13900139000',
        name: '美甲师_9000',
        password: expect.any(String),
      }),
      expect.objectContaining({ openId: 'openid-1' }),
    );
  });
  it('invitation registration binds through the invite flow and logs in without password setup', async () => {
    jest.spyOn(service, 'verifySessionToken').mockResolvedValue({ appId: 'wx-test', openId: 'openid-1' });
    jest.spyOn(service as any, 'exchangePhoneCode').mockResolvedValue('13900139000');
    clientAuth.registerClientByWechatInvite = jest.fn().mockResolvedValue({ client: { id: 12 } });
    prisma.clientUser.findUnique.mockResolvedValueOnce(null).mockResolvedValue({ id: 12, phone: '13900139000', passwordHash: '' });
    await expect(service.completeClient({ wechatSessionToken: 'session', phoneCode: 'phone-code', inviteCode: 'INVITE7', source: 'invite' })).resolves.toMatchObject({ authenticated: true, role: 'client', accessToken: 'client-jwt' });
    expect(clientAuth.registerClientByWechatInvite).toHaveBeenCalledWith({ phone: '13900139000', inviteCode: 'INVITE7', source: 'invite' }, expect.objectContaining({ openId: 'openid-1' }));
    expect(clientAuth.createPasswordSetupToken).not.toHaveBeenCalled();
  });

  it('quick booking registers, binds and logs in without password setup', async () => {
    jest.spyOn(service, 'verifySessionToken').mockResolvedValue({ appId: 'wx-test', openId: 'openid-1' });
    jest.spyOn(service as any, 'exchangePhoneCode').mockResolvedValue('13900139000');
    clientAuth.validateQuickBookingInvite = jest.fn().mockResolvedValue({ id: 7 });
    clientAuth.bindQuickBookingInvite = jest.fn().mockResolvedValue({ status: 'active' });
    clientAuth.registerClientByWechatInvite = jest.fn().mockResolvedValue({ client: { id: 12 } });
    prisma.clientUser.findUnique.mockResolvedValueOnce(null).mockResolvedValue({ id: 12, phone: '13900139000', passwordHash: '' });
    await expect(service.completeClient({ wechatSessionToken: 'session', phoneCode: 'phone-code', inviteCode: 'INVITE7', quickBookingTechId: 7 })).resolves.toMatchObject({ authenticated: true, role: 'client', accessToken: 'client-jwt' });
    expect(clientAuth.validateQuickBookingInvite).toHaveBeenCalledWith(7, 'INVITE7');
    expect(clientAuth.bindQuickBookingInvite).not.toHaveBeenCalled();
    expect(clientAuth.createPasswordSetupToken).not.toHaveBeenCalled();
    expect(prisma.wechatIdentity.create).toHaveBeenCalledTimes(1);
  });

  it('rejects disabled or mismatched quick booking invites before creating an account', async () => {
    jest.spyOn(service, 'verifySessionToken').mockResolvedValue({ appId: 'wx-test', openId: 'openid-1' });
    const exchange = jest.spyOn(service as any, 'exchangePhoneCode').mockResolvedValue('13900139000');
    prisma.clientUser.findFirst.mockResolvedValue(null);
    prisma.technician.findFirst.mockResolvedValue(null);
    clientAuth.validateQuickBookingInvite = jest.fn().mockRejectedValue(new Error('预约邀请已失效'));
    await expect(service.completeClient({ wechatSessionToken: 'session', phoneCode: 'phone-code', inviteCode: 'WRONG', quickBookingTechId: 7 })).rejects.toThrow('预约邀请已失效');
    expect(exchange).toHaveBeenCalled();
    expect(prisma.clientUser.create).not.toHaveBeenCalled();
  });

  it('resets client password when the authorized phone matches', async () => {
    jest.spyOn(service as any, 'exchangePhoneCode').mockResolvedValue('13800138000');
    await expect(
      service.resetClientPasswordByPhoneCode({
        phone: '13800138000',
        phoneCode: 'phone-code',
        newPassword: 'Newpass123',
      }),
    ).resolves.toEqual({ success: true });
    expect(clientAuth.resetPasswordByPhoneOwnership).toHaveBeenCalledWith(
      '13800138000',
      'Newpass123',
    );
  });

  it('rejects client password reset when the authorized phone mismatches', async () => {
    jest.spyOn(service as any, 'exchangePhoneCode').mockResolvedValue('13900139000');
    await expect(
      service.resetClientPasswordByPhoneCode({
        phone: '13800138000',
        phoneCode: 'phone-code',
        newPassword: 'Newpass123',
      }),
    ).rejects.toThrow('微信授权手机号与填写手机号不一致');
    expect(clientAuth.resetPasswordByPhoneOwnership).not.toHaveBeenCalled();
  });

  it('resets technician password when the authorized phone matches', async () => {
    jest.spyOn(service as any, 'exchangePhoneCode').mockResolvedValue('13800138000');
    await expect(
      service.resetTechnicianPasswordByPhoneCode({
        phone: '13800138000',
        phoneCode: 'phone-code',
        newPassword: 'Newpass123',
      }),
    ).resolves.toEqual({ success: true });
    expect(technicianAuth.resetPasswordByPhoneOwnership).toHaveBeenCalledWith(
      '13800138000',
      'Newpass123',
    );
  });

  it('sets technician initial password via authorized phone and returns login tokens', async () => {
    jest.spyOn(service as any, 'exchangePhoneCode').mockResolvedValue('13800138000');
    await expect(
      service.setTechnicianInitialPasswordByPhoneCode({
        phone: '13800138000',
        phoneCode: 'phone-code',
        newPassword: 'Newpass123',
      }),
    ).resolves.toEqual({ accessToken: 'tech-jwt' });
    expect(technicianAuth.setInitialPasswordByPhoneOwnership).toHaveBeenCalledWith(
      '13800138000',
      'Newpass123',
    );
  });

});
