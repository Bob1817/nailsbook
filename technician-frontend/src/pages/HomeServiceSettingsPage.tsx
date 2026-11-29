import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/feedback/ToastProvider';
import RegionSelect from '../components/RegionSelect';
import type { HomeServiceSettings, HomeServiceFeeConfig } from '../contexts/authTypes';

const defaultFeeConfig: HomeServiceFeeConfig = {
  distanceRanges: [
    { minDistance: 0, maxDistance: 3, baseFee: 0 },
    { minDistance: 3, maxDistance: 5, baseFee: 20 },
    { minDistance: 5, maxDistance: 10, baseFee: 40 },
    { minDistance: 10, maxDistance: -1, baseFee: 60 },
  ],
  timeSlotFees: {
    daytime: { start: '08:00', end: '18:00', fee: 0 },
    nighttime: { start: '18:00', end: '08:00', fee: 30 },
  },
  holidayFee: 20,
};

const defaultSettings: HomeServiceSettings = {
  enabled: false,
  serviceRadius: 10,
  feeConfig: defaultFeeConfig,
};

const STORAGE_KEY = 'home_service_settings';

const HomeServiceSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { technician, updateServiceType, updateTechnicianProfile } = useAuth();
  const toast = useToast();
  const [settings, setSettings] = useState<HomeServiceSettings>(defaultSettings);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'basic' | 'fee'>('basic');
  const [showAddressForm, setShowAddressForm] = useState(false);

  useEffect(() => {
    // 从 localStorage 或 technician 数据加载设置
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setSettings({ ...defaultSettings, ...parsed });
      } catch {
        // 使用默认设置
      }
    } else if (technician?.homeServiceSettings) {
      setSettings(technician.homeServiceSettings);
    }
  }, [technician?.homeServiceSettings]);

  const saveSettings = async (newSettings: HomeServiceSettings) => {
    setLoading(true);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));

      await updateServiceType({
        homeService: newSettings.enabled,
        shopService: technician?.shopService || false,
        shopAddresses: technician?.shopAddresses || [],
        homeServiceSettings: newSettings,
      });

      // Sync address location fields back to technician profile so city/serviceArea stay consistent
      if (newSettings.baseAddress) {
        await updateTechnicianProfile({
          province: newSettings.baseAddress.province || technician?.province || '',
          city: newSettings.baseAddress.city || technician?.city || '',
          serviceArea: newSettings.baseAddress.district || technician?.serviceArea || '',
        });
      }

      setSettings(newSettings);
      toast.success('设置已保存');
    } catch {
      toast.error('保存失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleEnabled = async () => {
    const newSettings = { ...settings, enabled: !settings.enabled };
    await saveSettings(newSettings);
  };

  const handleUpdateBaseAddress = (field: string, value: string) => {
    const currentBaseAddress = settings.baseAddress || { name: '', detailAddress: '' };
    setSettings({ ...settings, baseAddress: { ...currentBaseAddress, [field]: value } });
  };

  const handleUpdateBaseRegion = ({ province, city }: { province: string; city: string }) => {
    const currentBaseAddress = settings.baseAddress || { name: '', detailAddress: '' };
    setSettings({ ...settings, baseAddress: { ...currentBaseAddress, province, city } });
  };

  const handleOpenAddressForm = () => {
    // Pre-populate province/city/district from technician profile if not already set
    if (!settings.baseAddress?.province && technician?.province) {
      setSettings((s) => ({
        ...s,
        baseAddress: {
          name: s.baseAddress?.name || '',
          detailAddress: s.baseAddress?.detailAddress || '',
          ...s.baseAddress,
          province: s.baseAddress?.province || technician?.province || '',
          city: s.baseAddress?.city || technician?.city || '',
          district: s.baseAddress?.district || technician?.serviceArea || '',
        },
      }));
    }
    setShowAddressForm(true);
  };

  const handleUpdateFeeConfig = (updates: Partial<HomeServiceFeeConfig>) => {
    setSettings({
      ...settings,
      feeConfig: { ...settings.feeConfig, ...updates },
    });
  };

  const handleUpdateDistanceRange = (index: number, field: string, value: number) => {
    const newRanges = [...settings.feeConfig.distanceRanges];
    newRanges[index] = { ...newRanges[index], [field]: value };
    handleUpdateFeeConfig({ distanceRanges: newRanges });
  };

  const handleAddDistanceRange = () => {
    const lastRange = settings.feeConfig.distanceRanges[settings.feeConfig.distanceRanges.length - 1];
    const newRange = {
      minDistance: lastRange?.maxDistance === -1 ? lastRange.minDistance + 5 : lastRange?.maxDistance || 0,
      maxDistance: -1,
      baseFee: 0,
    };
    handleUpdateFeeConfig({
      distanceRanges: [...settings.feeConfig.distanceRanges, newRange],
    });
  };

  const handleRemoveDistanceRange = (index: number) => {
    const newRanges = settings.feeConfig.distanceRanges.filter((_, i) => i !== index);
    handleUpdateFeeConfig({ distanceRanges: newRanges });
  };

  const handleSubmit = async () => {
    if (settings.enabled && !settings.baseAddress?.detailAddress) {
      toast.error('请填写服务起点地址');
      return;
    }
    await saveSettings(settings);
  };

  return (
    <div className="flex h-[100dvh] flex-col bg-[var(--nb-page)]">
      {/* Header */}
      <div className="shrink-0 flex items-center gap-3 bg-[var(--nb-surface)]/95 px-5 py-3.5 backdrop-blur border-b border-[var(--nb-line)]">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--nb-page)] transition-colors active:bg-[var(--nb-page)]"
        >
          <svg className="h-5 w-5 text-[var(--nb-ink)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-[17px] font-semibold text-[var(--nb-ink)]">上门设置</h1>
      </div>

      {/* Enable Toggle */}
      <div className="flex-1 overflow-y-auto pb-32">
      <div className="px-5 py-4">
        <div className="rounded-2xl bg-[var(--nb-surface)] p-4 shadow-sm border border-[var(--nb-line)]">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-[var(--nb-ink)]">开启上门服务</h3>
              <p className="text-sm text-[var(--nb-secondary)] mt-1">开启后用户可在预约时选择上门美甲</p>
            </div>
            <button
              onClick={handleToggleEnabled}
              disabled={loading}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
                settings.enabled ? 'bg-[var(--nb-action)]' : 'bg-[var(--nb-pressed)]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  settings.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {settings.enabled && (
        <>
          {/* Tabs */}
          <div className="px-5 mb-4">
            <div className="flex rounded-xl bg-[var(--nb-page)] p-1">
              <button
                onClick={() => setActiveTab('basic')}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === 'basic'
                    ? 'bg-[var(--nb-surface)] text-[var(--nb-ink)] shadow-sm'
                    : 'text-[var(--nb-secondary)]'
                }`}
              >
                基础设置
              </button>
              <button
                onClick={() => setActiveTab('fee')}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeTab === 'fee'
                    ? 'bg-[var(--nb-surface)] text-[var(--nb-ink)] shadow-sm'
                    : 'text-[var(--nb-secondary)]'
                }`}
              >
                费用设置
              </button>
            </div>
          </div>

          {/* Basic Settings Tab */}
          {activeTab === 'basic' && (
            <div className="px-5 space-y-4">
              {/* Base Address */}
              <div className="rounded-2xl bg-[var(--nb-surface)] p-4 shadow-sm border border-[var(--nb-line)]">
                <h3 className="font-semibold text-[var(--nb-ink)] mb-3">服务起点地址</h3>
                <p className="text-sm text-[var(--nb-secondary)] mb-4">用户预约时将基于该地址计算距离</p>

                {settings.baseAddress?.detailAddress ? (
                  <div className="bg-[var(--nb-page)] rounded-xl p-4 mb-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-[var(--nb-ink)]">{settings.baseAddress.name || '常用地址'}</p>
                        <p className="text-sm text-[var(--nb-secondary)] mt-1">
                          {[settings.baseAddress.province, settings.baseAddress.city, settings.baseAddress.district, settings.baseAddress.detailAddress]
                            .filter(Boolean)
                            .join(' ')}
                        </p>
                        {settings.baseAddress.doorInfo && (
                          <p className="text-xs text-[var(--nb-secondary)] mt-1">{settings.baseAddress.doorInfo}</p>
                        )}
                      </div>
                      <button
                        onClick={handleOpenAddressForm}
                        className="text-sm text-[var(--nb-secondary)] font-medium"
                      >
                        修改
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={handleOpenAddressForm}
                    className="w-full py-4 border-2 border-dashed border-[var(--nb-line)] rounded-xl text-[var(--nb-secondary)] flex items-center justify-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    添加服务起点地址
                  </button>
                )}
              </div>

              {/* Service Radius */}
              <div className="rounded-2xl bg-[var(--nb-surface)] p-4 shadow-sm border border-[var(--nb-line)]">
                <h3 className="font-semibold text-[var(--nb-ink)] mb-3">服务范围</h3>
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="1"
                    max="50"
                    value={settings.serviceRadius}
                    onChange={(e) => setSettings({ ...settings, serviceRadius: parseInt(e.target.value) })}
                    className="flex-1 h-2 bg-[var(--nb-pressed)] rounded-lg appearance-none cursor-pointer accent-pink-500"
                  />
                  <span className="text-sm font-medium text-[var(--nb-ink)] w-16 text-right">
                    {settings.serviceRadius} km
                  </span>
                </div>
                <p className="text-xs text-[var(--nb-secondary)] mt-2">超出此范围的用户将无法预约上门服务</p>
              </div>
            </div>
          )}

          {/* Fee Settings Tab */}
          {activeTab === 'fee' && (
            <div className="px-5 space-y-4">
              {/* Distance-based Fees */}
              <div className="rounded-2xl bg-[var(--nb-surface)] p-4 shadow-sm border border-[var(--nb-line)]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-[var(--nb-ink)]">距离费用</h3>
                  <button
                    onClick={handleAddDistanceRange}
                    className="text-sm text-[var(--nb-secondary)] font-medium flex items-center gap-1"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    添加区间
                  </button>
                </div>

                <div className="space-y-3">
                  {settings.feeConfig.distanceRanges.map((range, index) => (
                    <div key={index} className="flex items-center gap-3 bg-[var(--nb-page)] rounded-xl p-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 text-sm text-[var(--nb-secondary)]">
                          <span>{range.minDistance}km</span>
                          <span>~</span>
                          <span>{range.maxDistance === -1 ? '不限' : `${range.maxDistance}km`}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={range.baseFee}
                          onChange={(e) => handleUpdateDistanceRange(index, 'baseFee', parseInt(e.target.value) || 0)}
                          className="w-16 px-2 py-1 text-sm border border-[var(--nb-line)] rounded-lg text-center"
                        />
                        <span className="text-sm text-[var(--nb-secondary)]">元</span>
                      </div>
                      {settings.feeConfig.distanceRanges.length > 1 && (
                        <button
                          onClick={() => handleRemoveDistanceRange(index)}
                          className="p-1 text-[var(--nb-muted)] hover:text-[var(--nb-secondary)]"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Time-based Fees */}
              <div className="rounded-2xl bg-[var(--nb-surface)] p-4 shadow-sm border border-[var(--nb-line)]">
                <h3 className="font-semibold text-[var(--nb-ink)] mb-4">时段费用</h3>

                <div className="space-y-4">
                  {/* Daytime */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-[var(--nb-ink)]">白天时段</p>
                      <p className="text-xs text-[var(--nb-secondary)]">
                        {settings.feeConfig.timeSlotFees.daytime.start} - {settings.feeConfig.timeSlotFees.daytime.end}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-[var(--nb-secondary)]">额外费用</span>
                      <input
                        type="number"
                        value={settings.feeConfig.timeSlotFees.daytime.fee}
                        onChange={(e) => {
                          const newTimeSlotFees = {
                            ...settings.feeConfig.timeSlotFees,
                            daytime: { ...settings.feeConfig.timeSlotFees.daytime, fee: parseInt(e.target.value) || 0 },
                          };
                          handleUpdateFeeConfig({ timeSlotFees: newTimeSlotFees });
                        }}
                        className="w-16 px-2 py-1 text-sm border border-[var(--nb-line)] rounded-lg text-center"
                      />
                      <span className="text-sm text-[var(--nb-secondary)]">元</span>
                    </div>
                  </div>

                  {/* Nighttime */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-[var(--nb-ink)]">夜间时段</p>
                      <p className="text-xs text-[var(--nb-secondary)]">
                        {settings.feeConfig.timeSlotFees.nighttime.start} - {settings.feeConfig.timeSlotFees.nighttime.end}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-[var(--nb-secondary)]">额外费用</span>
                      <input
                        type="number"
                        value={settings.feeConfig.timeSlotFees.nighttime.fee}
                        onChange={(e) => {
                          const newTimeSlotFees = {
                            ...settings.feeConfig.timeSlotFees,
                            nighttime: { ...settings.feeConfig.timeSlotFees.nighttime, fee: parseInt(e.target.value) || 0 },
                          };
                          handleUpdateFeeConfig({ timeSlotFees: newTimeSlotFees });
                        }}
                        className="w-16 px-2 py-1 text-sm border border-[var(--nb-line)] rounded-lg text-center"
                      />
                      <span className="text-sm text-[var(--nb-secondary)]">元</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Holiday Fee */}
              <div className="rounded-2xl bg-[var(--nb-surface)] p-4 shadow-sm border border-[var(--nb-line)]">
                <h3 className="font-semibold text-[var(--nb-ink)] mb-3">节假日费用</h3>
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[var(--nb-secondary)]">节假日额外费用</p>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={settings.feeConfig.holidayFee}
                      onChange={(e) => handleUpdateFeeConfig({ holidayFee: parseInt(e.target.value) || 0 })}
                      className="w-16 px-2 py-1 text-sm border border-[var(--nb-line)] rounded-lg text-center"
                    />
                    <span className="text-sm text-[var(--nb-secondary)]">元</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Address Form Modal */}
      {showAddressForm && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-[var(--nb-surface)] rounded-t-3xl sm:rounded-3xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-6 py-5 border-b border-[var(--nb-line)] flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--nb-ink)]">设置服务起点地址</h2>
              <button
                onClick={() => setShowAddressForm(false)}
                className="p-2 rounded-full hover:bg-[var(--nb-page)]"
              >
                <svg className="w-5 h-5 text-[var(--nb-secondary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--nb-ink)] mb-2">地址名称</label>
                <input
                  type="text"
                  value={settings.baseAddress?.name || ''}
                  onChange={(e) => handleUpdateBaseAddress('name', e.target.value)}
                  placeholder="如：工作室、家"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--nb-line)] focus:border-[var(--nb-ink)] focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-[var(--nb-ink)] mb-2">
                    所在城市
                    <span className="ml-2 text-xs font-normal text-[var(--nb-muted)]">与个人资料城市联动</span>
                  </label>
                  <RegionSelect
                    province={settings.baseAddress?.province || ''}
                    city={settings.baseAddress?.city || ''}
                    onChange={handleUpdateBaseRegion}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--nb-ink)] mb-2">区县（服务区域）</label>
                  <input
                    type="text"
                    value={settings.baseAddress?.district || ''}
                    onChange={(e) => handleUpdateBaseAddress('district', e.target.value)}
                    placeholder="区县，如：朝阳区"
                    className="w-full px-4 py-3 rounded-xl border border-[var(--nb-line)] focus:border-[var(--nb-ink)] focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--nb-ink)] mb-2">详细地址 <span className="text-[var(--nb-secondary)]">*</span></label>
                <input
                  type="text"
                  value={settings.baseAddress?.detailAddress || ''}
                  onChange={(e) => handleUpdateBaseAddress('detailAddress', e.target.value)}
                  placeholder="街道、门牌号"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--nb-line)] focus:border-[var(--nb-ink)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--nb-ink)] mb-2">门牌/房间号</label>
                <input
                  type="text"
                  value={settings.baseAddress?.doorInfo || ''}
                  onChange={(e) => handleUpdateBaseAddress('doorInfo', e.target.value)}
                  placeholder="如：A座 1201室"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--nb-line)] focus:border-[var(--nb-ink)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--nb-ink)] mb-2">联系电话</label>
                <input
                  type="tel"
                  value={settings.baseAddress?.phone || ''}
                  onChange={(e) => handleUpdateBaseAddress('phone', e.target.value)}
                  placeholder="联系电话"
                  className="w-full px-4 py-3 rounded-xl border border-[var(--nb-line)] focus:border-[var(--nb-ink)] focus:outline-none"
                />
              </div>
            </div>

            <div className="px-6 py-5 border-t border-[var(--nb-line)]">
              <button
                onClick={() => {
                  if (!settings.baseAddress?.detailAddress) {
                    toast.error('请填写详细地址');
                    return;
                  }
                  setShowAddressForm(false);
                }}
                className="w-full py-3.5 bg-[var(--nb-action)] text-[var(--nb-inverse)] font-medium rounded-xl active:scale-95 transition-transform"
              >
                确认地址
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Button */}
      {settings.enabled && (
        <div className="fixed bottom-0 left-0 right-0 bg-[var(--nb-surface)] border-t border-[var(--nb-line)] px-5 py-4 safe-area-bottom">
          <div className="mx-auto max-w-md">
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="w-full rounded-full bg-[var(--nb-action)] py-3.5 font-medium text-[var(--nb-inverse)] shadow-lg disabled:opacity-50"
            >
              {loading ? '保存中...' : '保存设置'}
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default HomeServiceSettingsPage;
