import { useEffect, useState } from 'react';

export type ViewportMode = 'mobile' | 'tablet' | 'desktop';

export interface ViewportInfo {
  mode: ViewportMode;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isTouchLayout: boolean;
}

const MOBILE_QUERY = '(max-width: 767px)';
const TABLET_QUERY = '(min-width: 768px) and (max-width: 1023px)';

function readViewport(): ViewportInfo {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return {
      mode: 'desktop',
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isTouchLayout: false,
    };
  }
  const isMobile = window.matchMedia(MOBILE_QUERY).matches;
  const isTablet = !isMobile && window.matchMedia(TABLET_QUERY).matches;
  const isDesktop = !isMobile && !isTablet;
  const mode: ViewportMode = isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop';
  return {
    mode,
    isMobile,
    isTablet,
    isDesktop,
    isTouchLayout: isMobile || isTablet,
  };
}

export function useViewportMode(): ViewportInfo {
  const [viewport, setViewport] = useState<ViewportInfo>(readViewport);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mMobile = window.matchMedia(MOBILE_QUERY);
    const mTablet = window.matchMedia(TABLET_QUERY);
    const sync = () => setViewport(readViewport());

    sync();
    mMobile.addEventListener('change', sync);
    mTablet.addEventListener('change', sync);
    return () => {
      mMobile.removeEventListener('change', sync);
      mTablet.removeEventListener('change', sync);
    };
  }, []);

  return viewport;
}
