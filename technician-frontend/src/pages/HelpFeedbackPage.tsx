import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/feedback/ToastProvider';
import { SubPageHeader } from '../components/SubPageHeader';

const SUPPORT_PHONE = '400-800-1234';
const SUPPORT_WECHAT = 'nailbook-service';

const FAQS: { q: string; a: string }[] = [
  {
    q: '客户如何绑定我？',
    a: '在【我的】页面找到你的专属邀请码或分享链接，发送给客户。客户注册时填写邀请码，或直接通过链接进入即可自动绑定。',
  },
  {
    q: '预约的状态流转是怎样的？',
    a: '客户发起预约后为「待报价」，你报价后变为「待确认」，客户确认并线下支付定金后进入「待上门/待到店」，服务开始为「服务中」，完成后为「已完成」。',
  },
  {
    q: '定金是如何处理的？',
    a: '系统不内置线上支付，定金通过线下方式收取。客户支付后在订单中标记「定金已付」，仅作状态记录。',
  },
  {
    q: '如何让作品出现在客户首页推荐？',
    a: '在【作品管理】中将作品设为「精品」，精品作品会展示在客户端首页的推荐位。',
  },
  {
    q: '上门与到店服务如何设置？',
    a: '在【我的】-【服务类型设置】中开启上门或到店，并在【上门设置】「店铺管理」中完善服务区域与门店信息。',
  },
];

const HelpFeedbackPage: React.FC = () => {
  const { technician } = useAuth();
  const toast = useToast();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [contact, setContact] = useState(technician?.phone || '');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState('');

  const copyWechat = () => {
    void navigator.clipboard.writeText(SUPPORT_WECHAT).then(() => toast.success('客服微信号已复制'));
  };

  const handleSubmitMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setSubmittedNotice('');
    try {
      const res = await fetch('/api/public/customer-service/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: trimmed,
          phone: contact.trim() || technician?.phone || undefined,
          name: technician?.name || undefined,
          source: 'technician_web_help',
          role: 'technician',
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || '提交失败，请稍后重试');
      }
      setContent('');
      setSubmittedNotice('留言已实时推送给官方客服并入库跟进，我们会尽快与你联系。');
      toast.success('客服留言已发送');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-[100dvh] flex-col bg-[var(--nb-page)]">
      <SubPageHeader title="帮助与反馈" />
      <div className="flex-1 overflow-y-auto px-5 py-4 pb-10">
        {/* 通道一：在线客服留言（实时推送钉钉 + 超管后台跟进） */}
        <h2 className="px-1 text-[15px] font-semibold text-[var(--nb-ink)]">在线留言客服</h2>
        <form
          onSubmit={handleSubmitMessage}
          className="mt-3 rounded-[24px] bg-[var(--nb-surface)] p-5 shadow-[0_18px_36px_rgba(0,0,0,0.05)]"
        >
          <p className="text-xs leading-5 text-[var(--nb-secondary)]">
            提交后将实时提醒官方客服并同步至工单后台，如急需 1 对 1 协助也可直接复制下方客服微信。
          </p>
          <div className="mt-3.5 space-y-3">
            <input
              type="text"
              maxLength={30}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="联系电话或微信号（方便客服回访）"
              className="h-11 w-full rounded-xl border border-[var(--nb-line)] bg-[var(--nb-page)] px-3.5 text-sm text-[var(--nb-ink)] placeholder:text-[var(--nb-muted)] focus:outline-none"
            />
            <textarea
              rows={4}
              maxLength={500}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="请描述你遇到的问题、需求建议或需要协助的事项..."
              className="w-full rounded-xl border border-[var(--nb-line)] bg-[var(--nb-page)] p-3.5 text-sm leading-relaxed text-[var(--nb-ink)] placeholder:text-[var(--nb-muted)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting || !content.trim()}
              className="min-h-[44px] w-full rounded-xl bg-[var(--nb-action)] text-sm font-semibold text-[var(--nb-inverse)] disabled:opacity-50"
            >
              {submitting ? '正在发送...' : '发送留言给客服'}
            </button>
            {submittedNotice && (
              <p className="rounded-xl bg-[var(--nb-page)] px-3.5 py-2.5 text-xs leading-5 text-[var(--nb-ink)]">
                {submittedNotice}
              </p>
            )}
          </div>
        </form>

        {/* 通道二：专属客服微信 / 电话 */}
        <h2 className="mt-6 px-1 text-[15px] font-semibold text-[var(--nb-ink)]">1 对 1 客服通道</h2>
        <section className="mt-3 overflow-hidden rounded-[24px] bg-[var(--nb-surface)] shadow-[0_18px_36px_rgba(0,0,0,0.05)]">
          <button
            type="button"
            onClick={copyWechat}
            className="flex w-full items-center justify-between gap-3 border-b border-[var(--nb-line)] px-5 py-4 text-left active:bg-[var(--nb-page)]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[var(--nb-page)] text-lg">💬</span>
              <div>
                <p className="text-[15px] text-[var(--nb-ink)]">官方客服微信</p>
                <p className="mt-0.5 text-xs text-[var(--nb-muted)]">{SUPPORT_WECHAT}</p>
              </div>
            </div>
            <span className="text-xs font-medium text-[var(--nb-ink)]">复制添加</span>
          </button>
          <a
            href={`tel:${SUPPORT_PHONE}`}
            className="flex items-center justify-between gap-3 px-5 py-4 active:bg-[var(--nb-page)]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[var(--nb-page)] text-lg">📞</span>
              <div>
                <p className="text-[15px] text-[var(--nb-ink)]">客服电话</p>
                <p className="mt-0.5 text-xs text-[var(--nb-muted)]">{SUPPORT_PHONE}</p>
              </div>
            </div>
            <span className="text-xs font-medium text-[var(--nb-ink)]">拨打</span>
          </a>
        </section>
        <p className="mt-3 px-1 text-xs leading-5 text-[var(--nb-muted)]">客服工作时间：每日 9:00 - 21:00</p>

        {/* 常见问题 */}
        <h2 className="mt-6 px-1 text-[15px] font-semibold text-[var(--nb-ink)]">常见问题</h2>
        <section className="mt-3 overflow-hidden rounded-[24px] bg-[var(--nb-surface)] shadow-[0_18px_36px_rgba(0,0,0,0.05)]">
          {FAQS.map((faq, index) => {
            const open = openIndex === index;
            return (
              <div key={faq.q} className={index === FAQS.length - 1 ? '' : 'border-b border-[var(--nb-line)]'}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(open ? null : index)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left active:bg-[var(--nb-page)]"
                >
                  <span className="text-[15px] text-[var(--nb-ink)]">{faq.q}</span>
                  <svg
                    className={`h-4 w-4 shrink-0 text-[var(--nb-muted)] transition-transform ${open ? 'rotate-180' : ''}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {open && (
                  <p className="px-5 pb-4 text-sm leading-6 text-[var(--nb-secondary)]">{faq.a}</p>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};

export default HelpFeedbackPage;
