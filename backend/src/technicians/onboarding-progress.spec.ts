import { computeTechnicianOnboardingProgress } from './onboarding-progress';

describe('computeTechnicianOnboardingProgress', () => {
  it('flags first_login as blocker for a brand-new technician who never logged in', () => {
    const progress = computeTechnicianOnboardingProgress({
      lastLoginAt: null,
      city: null,
      socialMedia: {},
      shopService: false,
      homeService: false,
      brandProfile: null,
      _count: { customers: 0, orders: 0, nailWorks: 0, bookingQuotes: 0 },
    });

    expect(progress.completedCount).toBe(0);
    expect(progress.totalCount).toBe(6);
    expect(progress.percent).toBe(0);
    expect(progress.isCompleted).toBe(false);
    expect(progress.currentBlockerKey).toBe('first_login');
    expect(progress.currentBlockerLabel).toBe('首次登录工作台');
  });

  it('pinpoints incomplete service form configuration as current blocker', () => {
    const progress = computeTechnicianOnboardingProgress({
      lastLoginAt: new Date('2026-12-01T10:00:00Z'),
      city: '杭州市',
      socialMedia: JSON.stringify({ wechat: 'Luna_Nails' }),
      shopService: true,
      shopAddresses: '[]',
      homeService: false,
      brandProfile: { publicationStatus: 'draft' },
      _count: { customers: 0, orders: 0, nailWorks: 2, bookingQuotes: 0 },
    });

    expect(progress.completedCount).toBe(3); // first_login, basic_profile, works_uploaded
    expect(progress.currentBlockerKey).toBe('service_form');
    const serviceStep = progress.steps.find((s) => s.key === 'service_form');
    expect(serviceStep?.completed).toBe(false);
    expect(serviceStep?.detail).toContain('到店未完');
  });

  it('returns 100% completed when all 6 milestones are satisfied', () => {
    const progress = computeTechnicianOnboardingProgress({
      lastLoginAt: new Date('2026-12-01T10:00:00Z'),
      city: '杭州市',
      socialMedia: { wechat: 'Luna_Nails' },
      shopService: true,
      shopAddresses: JSON.stringify([
        { name: '听栖工作室', detailAddress: '西湖区', bookingSelected: true },
      ]),
      homeService: false,
      brandProfile: { publicationStatus: 'published' },
      _count: { customers: 1, orders: 0, nailWorks: 4, bookingQuotes: 1 },
    });

    expect(progress.completedCount).toBe(6);
    expect(progress.percent).toBe(100);
    expect(progress.isCompleted).toBe(true);
    expect(progress.currentBlockerKey).toBeNull();
    expect(progress.currentBlockerLabel).toBeNull();
  });
});
