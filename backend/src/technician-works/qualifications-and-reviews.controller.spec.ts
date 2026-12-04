import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { QualificationsController } from './qualifications.controller';
import { ReviewsController } from './reviews.controller';

describe('QualificationsController & ReviewsController technicianId isolation', () => {
  const createPrismaMock = () => ({
    technicianQualification: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({
        id: 10,
        type: 'certification',
        title: '高级美甲师认证',
        detail: '国家职业资格',
        organization: '行业协会',
        year: 2026,
        month: 5,
        imageUrl: null,
        isVerified: false,
        sortOrder: 1,
      }),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    serviceReview: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    technicianFeaturedComment: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  });

  describe('QualificationsController', () => {
    it('passes req.user.technicianId on list, create, update, delete', async () => {
      const prisma = createPrismaMock();
      const controller = new QualificationsController(prisma as any);
      const req = { user: { technicianId: 42 } };

      await controller.list(req);
      expect(prisma.technicianQualification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { technicianId: 42 } }),
      );

      await controller.create(req, {
        type: 'certification',
        title: '高级美甲师认证',
        detail: '国家职业资格',
        organization: '行业协会',
        year: 2026,
        sortOrder: 1,
      });
      expect(prisma.technicianQualification.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ technicianId: 42 }),
        }),
      );

      prisma.technicianQualification.findFirst.mockResolvedValueOnce(null);
      await expect(controller.update(req, 99, { title: 'x' })).rejects.toThrow(NotFoundException);
      expect(prisma.technicianQualification.findFirst).toHaveBeenCalledWith({
        where: { id: 99, technicianId: 42 },
      });

      prisma.technicianQualification.findFirst.mockResolvedValueOnce({ id: 10, technicianId: 42 });
      await controller.delete(req, 10);
      expect(prisma.technicianQualification.delete).toHaveBeenCalledWith({ where: { id: 10 } });
    });

    it('rejects requests without req.user.technicianId instead of querying with undefined', async () => {
      const prisma = createPrismaMock();
      const controller = new QualificationsController(prisma as any);

      await expect(controller.list({ user: {} })).rejects.toThrow(UnauthorizedException);
      await expect(
        controller.create({ user: { id: 999 } }, { type: 'certification', title: 't', detail: 'd', year: 2026 }),
      ).rejects.toThrow(UnauthorizedException);
      expect(prisma.technicianQualification.findMany).not.toHaveBeenCalled();
      expect(prisma.technicianQualification.create).not.toHaveBeenCalled();
    });
  });

  describe('ReviewsController', () => {
    it('passes req.user.technicianId on list, getFeatured, setFeatured, removeFeatured', async () => {
      const prisma = createPrismaMock();
      const controller = new ReviewsController(prisma as any);
      const req = { user: { technicianId: 55 } };

      await controller.list(req, '1', '20');
      expect(prisma.serviceReview.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { technicianId: 55 } }),
      );
      expect(prisma.technicianFeaturedComment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { technicianId: 55 } }),
      );

      await controller.getFeatured(req);
      expect(prisma.technicianFeaturedComment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { technicianId: 55 } }),
      );

      prisma.serviceReview.findFirst.mockResolvedValueOnce({ id: 7, technicianId: 55 });
      await controller.setFeatured(req, 7);
      expect(prisma.serviceReview.findFirst).toHaveBeenCalledWith({
        where: { id: 7, technicianId: 55 },
      });
      expect(prisma.technicianFeaturedComment.create).toHaveBeenCalledWith({
        data: { technicianId: 55, commentId: 7, sortOrder: 1 },
      });

      await controller.removeFeatured(req, 7);
      expect(prisma.technicianFeaturedComment.deleteMany).toHaveBeenCalledWith({
        where: { technicianId: 55, commentId: 7 },
      });
    });

    it('rejects requests without req.user.technicianId', async () => {
      const prisma = createPrismaMock();
      const controller = new ReviewsController(prisma as any);

      await expect(controller.list({ user: {} })).rejects.toThrow(UnauthorizedException);
      await expect(controller.removeFeatured({ user: { id: 1 } }, 7)).rejects.toThrow(UnauthorizedException);
      expect(prisma.serviceReview.findMany).not.toHaveBeenCalled();
      expect(prisma.technicianFeaturedComment.deleteMany).not.toHaveBeenCalled();
    });
  });
});
