export interface MiniprogramLaunchLinks {
  appId: string | null;
  path: string;
  urlLink: string | null;
  schemeUrl: string | null;
  expiresAt: string | null;
}

export interface MobileEnv {
  isMobile: boolean;
  isWeChat: boolean;
}

export function detectMobileEnv(): MobileEnv {
  if (typeof navigator === 'undefined') {
    return { isMobile: false, isWeChat: false };
  }
  const ua = navigator.userAgent || '';
  return {
    isMobile: /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(ua),
    isWeChat: /MicroMessenger/i.test(ua),
  };
}

export async function fetchMiniprogramLaunchLinks(options?: {
  target?: 'login' | 'artist' | 'home';
  phone?: string;
}): Promise<MiniprogramLaunchLinks | null> {
  const params = new URLSearchParams({ target: options?.target || 'home' });
  if (options?.phone) params.set('phone', options.phone);

  try {
    const res = await fetch(`/api/public/miniprogram/launch-link?${params.toString()}`);
    if (!res.ok) return null;
    return (await res.json()) as MiniprogramLaunchLinks;
  } catch {
    return null;
  }
}

export function pickLaunchUrl(
  links: MiniprogramLaunchLinks | null,
  env: MobileEnv,
): string | null {
  if (!links) return null;
  if (env.isWeChat) return links.urlLink || null;
  return links.urlLink || links.schemeUrl || null;
}
