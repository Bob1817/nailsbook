import { assertPhoneAvailable } from '../common/account-role-policy';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateTechnicianDto } from './dto/create-technician.dto';
import { UpdateTechnicianDto } from './dto/update-technician.dto';
import { UpdateTechnicianStatusDto } from './dto/update-technician-status.dto';
import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { generateRandomPassword } from '../common/auth/random-password';
import {
  decryptManagedPassword,
  encryptManagedPassword,
} from '../common/auth/managed-password';
import { ensureDefaultFreeSubscription } from '../subscriptions/subscription-defaults';
import { computeTechnicianOnboardingProgress } from './onboarding-progress';

@Injectable()
export class TechniciansService {
  constructor(private prisma: PrismaService) {}

  private parseSocialMedia(socialMedia?: string | null) {
    if (!socialMedia) {
      return {};
    }

    try {
      const parsed = JSON.parse(socialMedia);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private mapTechnician<
    T extends {
      socialMedia?: string | null;
      passwordHash?: string | null;
      managedPasswordCiphertext?: string | null;
      lastLoginAt?: Date | string | null;
      city?: string | null;
      serviceArea?: string | null;
      shopService?: boolean | null;
      shopAddresses?: string | null;
      homeService?: boolean | null;
      homeServiceSettings?: unknown;
      brandProfile?: {
        publicationStatus?: string | null;
        publishedAt?: Date | string | null;
      } | null;
      _count?: {
        customers?: number;
        orders?: number;
        nailWorks?: number;
        services?: number;
        bookingQuotes?: number;
      } | null;
    },
  >(technician: T, withOnboardingProgress = false) {
    const { passwordHash, managedPasswordCiphertext, ...safe } = technician;
    const parsedSocial = this.parseSocialMedia(technician.socialMedia);
    return {
      ...safe,
      passwordConfigured: Boolean(passwordHash),
      managedPasswordAvailable: Boolean(managedPasswordCiphertext),
      socialMedia: parsedSocial,
      ...(withOnboardingProgress
        ? {
            onboardingProgress: computeTechnicianOnboardingProgress({
              ...technician,
              socialMedia: parsedSocial,
            }),
          }
        : {}),
    };
  }

  async findAll(
    page: number = 1,
    limit: number = 20,
    status?: string,
    search?: string,
    onboardingBlocker?: string,
  ) {
    const where: any = { isDemo: false };

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { phone: { contains: search } },
      ];
    }

    const include = {
      subscription: {
        include: {
          plan: { select: { id: true, name: true, code: true, price: true } },
        },
      },
      brandProfile: {
        select: {
          publicationStatus: true,
          publishedAt: true,
        },
      },
      _count: {
        select: {
          customers: true,
          orders: true,
          nailWorks: true,
          services: true,
          bookingQuotes: true,
        },
      },
    };

    const blocker = onboardingBlocker?.trim();
    if (blocker) {
      const allTechnicians = await this.prisma.technician.findMany({
        where,
        include,
        orderBy: { createdAt: 'desc' },
      });
      const mapped = allTechnicians
        .map((technician) => this.mapTechnician(technician, true))
        .filter((item) => {
          const prog = item.onboardingProgress;
          if (!prog) return false;
          if (blocker === 'completed') return prog.isCompleted;
          return prog.currentBlockerKey === blocker;
        });
      const total = mapped.length;
      const start = (page - 1) * limit;
      return {
        data: mapped.slice(start, start + limit),
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    }

    const [technicians, total] = await Promise.all([
      this.prisma.technician.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include,
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.technician.count({ where }),
    ]);

    return {
      data: technicians.map((technician) =>
        this.mapTechnician(technician, true),
      ),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: number) {
    const technician = await this.prisma.technician.findUnique({
      where: { id },
      include: {
        customers: true,
        orders: true,
        revenues: true,
        subscription: {
          include: {
            plan: { select: { id: true, name: true, code: true, price: true } },
          },
        },
        brandProfile: {
          select: {
            publicationStatus: true,
            publishedAt: true,
          },
        },
        _count: {
          select: {
            customers: true,
            orders: true,
            nailWorks: true,
            services: true,
            bookingQuotes: true,
          },
        },
      },
    });

    if (!technician) {
      throw new NotFoundException('Technician not found');
    }

    return this.mapTechnician(technician, true);
  }

  async create(dto: CreateTechnicianDto) {
    await assertPhoneAvailable(this.prisma, dto.phone);
    const existing = await this.prisma.technician.findUnique({
      where: { phone: dto.phone },
    });

    if (existing) {
      throw new ConflictException(
        'Technician with this phone number already exists',
      );
    }

    const invitationCode = this.generateInvitationCode();

    // 超管直建账号使用独立随机临时密码，并标记首次登录强制改密。
    const initialPassword = generateRandomPassword();
    const passwordHash = await bcrypt.hash(initialPassword, 10);
    const technician = await this.prisma.technician.create({
      data: {
        ...dto,
        invitationCode,
        status: 'active',
        dailyBookingLimit: 6,
        passwordHash,
        managedPasswordCiphertext: encryptManagedPassword(initialPassword),
        mustChangePassword: true,
      },
    });

    await ensureDefaultFreeSubscription(
      this.prisma,
      technician.id,
      technician.createdAt,
    );

    return this.mapTechnician(technician);
  }

  async updateStatus(id: number, dto: UpdateTechnicianStatusDto) {
    const changed = await this.prisma.technician.updateMany({
      where: { id, status: { not: 'deleted' } },
      data: { status: dto.status },
    });
    if (!changed.count) throw new BadRequestException('账号不存在或已注销，不能恢复');
    const technician = await this.prisma.technician.findUniqueOrThrow({ where: { id } });
    return this.mapTechnician(technician);
  }

  async deleteTechnician(id: number) {
    throw new BadRequestException('请通过账号注销申请审核执行注销，不能直接删除账号');
  }

  async disableTechnician(id: number) {
    const technician = await this.prisma.technician.findUnique({
      where: { id },
    });
    if (!technician) throw new NotFoundException('美甲师不存在');
    if (technician.status === 'deleted') throw new BadRequestException('已注销账号不能操作');
    if (technician.status === 'suspended')
      return this.mapTechnician(technician);

    const disabled = await this.prisma.technician.update({
      where: { id, status: { not: 'deleted' } },
      data: { status: 'suspended' },
    });
    return this.mapTechnician(disabled);
  }

  async update(id: number, dto: UpdateTechnicianDto) {
    const existing = await this.prisma.technician.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Technician not found');
    if (existing.status === 'deleted') throw new BadRequestException('已注销账号不能修改');

    if (dto.phone && dto.phone !== existing.phone) {
      await assertPhoneAvailable(this.prisma, dto.phone);
      const phoneInUse = await this.prisma.technician.findUnique({
        where: { phone: dto.phone },
      });
      if (phoneInUse) {
        throw new ConflictException('该手机号已被其他美甲师使用');
      }
    }

    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.avatarUrl !== undefined) data.avatarUrl = dto.avatarUrl || null;
    if (dto.city !== undefined) data.city = dto.city || null;
    if (dto.serviceArea !== undefined)
      data.serviceArea = dto.serviceArea || null;
    if (dto.status !== undefined) data.status = dto.status;

    const updated = await this.prisma.technician.update({
      where: { id, status: { not: 'deleted' } },
      data,
      include: { subscription: true, inviteKey: true },
    });

    return this.mapTechnician(updated);
  }

  async resetPassword(technicianId: number) {
    const technician = await this.prisma.technician.findUnique({
      where: { id: technicianId },
    });
    if (!technician) throw new NotFoundException('美甲师不存在');
    if (technician.status === 'deleted') {
      throw new BadRequestException('该账号已删除，无法重置密码');
    }

    const tempPassword = generateRandomPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    await this.prisma.technician.update({
      where: { id: technicianId },
      data: {
        passwordHash,
        managedPasswordCiphertext: encryptManagedPassword(tempPassword),
        tokenVersion: { increment: 1 },
        mustChangePassword: true,
      },
    });

    return { tempPassword };
  }

  async getManagedPassword(technicianId: number) {
    const technician = await this.prisma.technician.findUnique({
      where: { id: technicianId },
    });
    if (!technician) throw new NotFoundException('美甲师不存在');
    if (!technician.managedPasswordCiphertext) {
      throw new BadRequestException('当前密码由用户自行设置，需重置后方可查看');
    }
    return {
      password: decryptManagedPassword(technician.managedPasswordCiphertext),
    };
  }

  async generateInviteKey(technicianId: number, note?: string) {
    const technician = await this.prisma.technician.findUnique({
      where: { id: technicianId },
      include: { inviteKey: true },
    });
    if (!technician) throw new NotFoundException('美甲师不存在');

    if (technician.passwordHash) {
      throw new BadRequestException('该账号已激活，无需邀请密钥');
    }

    // 若已有未使用的密钥，直接返回
    if (technician.inviteKey && !technician.inviteKey.usedAt) {
      return technician.inviteKey;
    }

    // 生成新密钥并预绑定到该美甲师
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let key = '';
    let attempt = 0;
    do {
      key = '';
      for (let i = 0; i < 16; i++)
        key += chars[Math.floor(Math.random() * chars.length)];
      attempt++;
    } while (
      (await this.prisma.technicianInviteKey.findUnique({ where: { key } })) &&
      attempt < 10
    );

    return this.prisma.technicianInviteKey.create({
      data: {
        key,
        note:
          note?.trim() ||
          `美甲师 ${technician.name} (${technician.phone}) 激活密钥`,
        usedByTechnicianId: technicianId,
        // usedAt 不设，留作"已分配未使用"状态
      },
    });
  }

  private generateInvitationCode(): string {
    return crypto.randomBytes(4).toString('hex').toUpperCase();
  }
}
