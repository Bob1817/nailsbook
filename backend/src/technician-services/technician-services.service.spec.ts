import { TechnicianServicesService } from './technician-services.service';

describe('TechnicianServicesService', () => {
  const prisma = {
    technician: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    service: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
  };
  let service: TechnicianServicesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TechnicianServicesService(prisma as never);
  });

  it('persists service price and duration when creating an item', async () => {
    prisma.technician.findUnique.mockResolvedValueOnce({
      id: 7,
      serviceItems: '[]',
    });
    prisma.technician.update.mockResolvedValue({});
    prisma.service.count.mockResolvedValue(0);
    prisma.service.create.mockResolvedValue({});
    prisma.service.findMany.mockResolvedValue([
      {
        id: 1,
        publicId: 'svc-test',
        name: '法式美甲',
        description: null,
        category: 'color_style',
        priceMinFen: 26800,
        durationMinutes: 120,
        isBookable: true,
        sortOrder: 1,
        createdAt: new Date('2026-08-21T00:00:00Z'),
        updatedAt: new Date('2026-08-21T00:00:00Z'),
      },
    ]);

    const result = await service.create(7, {
      name: '法式美甲',
      category: 'color_style',
      price: 268,
      durationMinutes: 120,
    });

    expect(prisma.service.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: '法式美甲',
          priceMinFen: 26800,
          durationMinutes: 120,
        }),
      }),
    );
    const saved = JSON.parse(
      prisma.technician.update.mock.calls.at(-1)[0].data.serviceItems,
    );
    expect(saved[0]).toMatchObject({ price: 268, durationMinutes: 120 });
  });

  it('rejects creating a service without a valid price and duration', async () => {
    prisma.technician.findUnique.mockResolvedValue({
      id: 7,
      serviceItems: '[]',
    });

    await expect(
      service.create(7, {
        name: '法式美甲',
        category: 'color_style',
        price: Number.NaN,
        durationMinutes: 10,
      }),
    ).rejects.toThrow('请输入有效服务价格');
    expect(prisma.technician.update).not.toHaveBeenCalled();
  });

  it('accepts a zero-duration surcharge and rejects an unknown category', async () => {
    prisma.technician.findUnique.mockResolvedValueOnce({ id: 7, serviceItems: '[]' });
    prisma.technician.update.mockResolvedValue({});
    prisma.service.count.mockResolvedValue(0);
    prisma.service.create.mockResolvedValue({});
    prisma.service.findMany.mockResolvedValue([{ id: 2, publicId: 'night', name: '晚间服务费', description: null, category: 'surcharge_night', priceMinFen: 3000, durationMinutes: 0, isBookable: true, sortOrder: 1, createdAt: new Date(), updatedAt: new Date() }]);

    await service.create(7, { name: '晚间服务费', category: 'surcharge_night', price: 30, durationMinutes: 0 });
    expect(prisma.service.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ category: 'surcharge_night', durationMinutes: 0 }) }));

    await expect(service.create(7, { name: '未知项目', category: 'unknown' as never, price: 10, durationMinutes: 30 })).rejects.toThrow('服务分类无效');
  });

  it('validates and stores the default deposit rule', async () => {
    prisma.technician.update.mockResolvedValue({ depositMode: 'percentage', depositValue: 2000 });

    await expect(service.updatePricingSettings(7, { depositMode: 'percentage', depositValue: 10001 })).rejects.toThrow('定金设置无效');
    await expect(service.updatePricingSettings(7, { depositMode: 'other', depositValue: 0 })).rejects.toThrow('定金设置无效');
    await service.updatePricingSettings(7, { depositMode: 'percentage', depositValue: 2000 });
    expect(prisma.technician.update).toHaveBeenLastCalledWith(expect.objectContaining({ data: { depositMode: 'percentage', depositValue: 2000 } }));
  });

  it('persists starting priceType, mirrors it to technician.serviceItems, and forces fixed for surcharges', async () => {
    prisma.technician.findUnique.mockResolvedValue({ id: 7, serviceItems: '[]' });
    prisma.technician.update.mockResolvedValue({});
    prisma.service.count.mockResolvedValue(0);
    prisma.service.create.mockResolvedValue({});
    prisma.service.findMany.mockResolvedValueOnce([
      {
        id: 10,
        publicId: 'svc-starting',
        name: '高定穿戴甲设计',
        description: null,
        category: 'color_style',
        priceType: 'starting',
        priceMinFen: 19800,
        priceMaxFen: null,
        durationMinutes: 120,
        isBookable: true,
        sortOrder: 1,
        depositMode: 'none',
        depositValue: 0,
        createdAt: new Date('2026-08-21T00:00:00Z'),
        updatedAt: new Date('2026-08-21T00:00:00Z'),
      },
    ]).mockResolvedValueOnce([
      {
        id: 10,
        publicId: 'svc-starting',
        name: '高定穿戴甲设计',
        description: null,
        category: 'color_style',
        priceType: 'starting',
        priceMinFen: 19800,
        priceMaxFen: null,
        durationMinutes: 120,
        isBookable: true,
        sortOrder: 1,
        depositMode: 'none',
        depositValue: 0,
        createdAt: new Date('2026-08-21T00:00:00Z'),
        updatedAt: new Date('2026-08-21T00:00:00Z'),
      },
    ]);

    await service.create(7, {
      name: '高定穿戴甲设计',
      category: 'color_style',
      priceType: 'starting',
      price: 198,
      durationMinutes: 120,
    });

    expect(prisma.service.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          priceType: 'starting',
          priceMinFen: 19800,
          priceMaxFen: null,
        }),
      }),
    );
    const mirrored = JSON.parse(
      prisma.technician.update.mock.calls.at(-1)[0].data.serviceItems,
    );
    expect(mirrored[0]).toMatchObject({ priceType: 'starting', price: 198 });

    prisma.service.findMany.mockResolvedValue([]);
    await service.create(7, {
      name: '上门服务费',
      category: 'surcharge_home',
      priceType: 'starting',
      price: 50,
      durationMinutes: 0,
    });
    expect(prisma.service.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          priceType: 'fixed',
          priceMinFen: 5000,
          priceMaxFen: 5000,
        }),
      }),
    );

    prisma.service.count.mockResolvedValue(1);
    prisma.service.findFirst.mockResolvedValueOnce({
      id: 10,
      publicId: 'svc-starting',
      name: '法式美甲',
      category: 'color_style',
      priceType: 'fixed',
      priceMinFen: 29800,
      priceMaxFen: 29800,
      durationMinutes: 90,
      depositMode: 'none',
      depositValue: 0,
    });
    prisma.service.update.mockResolvedValue({});
    await service.update(7, 'svc-starting', { priceType: 'starting' });
    expect(prisma.service.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 10 },
        data: expect.objectContaining({
          priceType: 'starting',
          priceMaxFen: null,
        }),
      }),
    );
  });
});
