import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'hero' | 'footer' | 'mobile-drawer' | 'card';
  onAfterTrigger?: () => void;
}

function getSafeApkUrl(): string | null {
  const configured = (import.meta.env.VITE_ANDROID_APK_URL as string | undefined)?.trim();
  if (!configured) return null;
  if (configured.startsWith('/downloads/') && configured.endsWith('.apk')) {
    return configured;
  }
  try {
    const parsed = new URL(configured);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function PWAInstallButton({
  variant = 'navbar',
  onAfterTrigger,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalling, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [guideMode, setGuideMode] = useState<'ios' | 'browser' | null>(null);
  const [apkDownloading, setApkDownloading] = useState(false);

  const apkUrl = useMemo(() => getSafeApkUrl(), []);

  const triggerApkDownload = (url: string) => {
    setApkDownloading(true);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'the-yumm-yumm.apk';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => setApkDownloading(false), 1800);
  };

  const handleClick = async () => {
    if (isInstalled || isInstalling) return;

    // 1. Primary path: Native PWA browser install prompt (beforeinstallprompt)
    if (isInstallable) {
      await install();
      onAfterTrigger?.();
      return;
    }

    // 2. iOS Safari one-tap instruction card
    if (isIOS) {
      setGuideMode('ios');
      return;
    }

    // 3. Direct Android APK download fallback if configured
    if (isAndroid && apkUrl) {
      triggerApkDownload(apkUrl);
      onAfterTrigger?.();
      return;
    }

    // 4. Clean monochrome browser install guide (with optional APK fallback link if configured)
    setGuideMode('browser');
  };

  if (isInstalled) {
    if (variant === 'navbar') {
      return (
        <span className="hidden sm:inline-flex items-center gap-1.5 border border-[#111111]/25 bg-[#111111]/5 px-3 py-2 text-xs font-semibold text-[#111111]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>App Installed</span>
        </span>
      );
    }
    return (
      <span
        className={`inline-flex items-center gap-2 border px-3.5 py-2.5 text-xs font-semibold ${
          variant === 'hero' || variant === 'footer'
            ? 'border-white/40 bg-white/10 text-white'
            : 'border-[#111111]/30 bg-[#111111]/5 text-[#111111]'
        }`}
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>App Installed</span>
      </span>
    );
  }

  const busy = isInstalling || apkDownloading;

  let buttonClass =
    'btn-tactile inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-70 ';

  if (variant === 'navbar') {
    buttonClass +=
      'border border-[#111111] bg-white text-[#111111] px-2.5 sm:px-3.5 py-2 text-xs hover:bg-[#111111] hover:text-white';
  } else if (variant === 'hero') {
    buttonClass +=
      'border border-white/60 bg-transparent text-white px-4 py-3.5 text-xs sm:text-sm hover:border-white hover:bg-white hover:text-[#111111]';
  } else if (variant === 'footer') {
    buttonClass +=
      'border border-white bg-white text-[#111111] px-4 py-2.5 text-xs font-bold hover:bg-[#111111] hover:text-white';
  } else if (variant === 'card') {
    buttonClass +=
      'border border-[#111111] bg-white text-[#111111] px-4 py-2.5 text-xs font-bold hover:bg-[#111111] hover:text-white';
  } else {
    buttonClass +=
      'w-full border border-[#111111] bg-[#111111] text-white px-4 py-3 text-sm hover:bg-white hover:text-[#111111]';
  }

  const iconEl = busy ? (
    <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
  ) : variant === 'navbar' || variant === 'card' ? (
    <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
  ) : (
    <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
  );

  const labelEl = busy ? (
    <span>{apkDownloading ? 'Downloading APK...' : 'Installing App...'}</span>
  ) : variant === 'navbar' ? (
    <>
      <span className="sm:hidden">Install</span>
      <span className="hidden sm:inline">Install App</span>
    </>
  ) : (
    <span>Install App</span>
  );

  const inIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={handleClick}
        aria-label="Install The Yumm Yumm App"
        className={buttonClass}
      >
        {iconEl}
        {labelEl}
      </button>

      {guideMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/70 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Install The Yumm Yumm App Instructions"
        >
          <div
            className="absolute inset-0"
            onClick={() => setGuideMode(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm border-2 border-[#111111] bg-white text-[#111111] shadow-2xl">
            <div className="flex items-center justify-between bg-[#111111] text-white px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold tracking-tight">
                  Install The Yumm Yumm App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGuideMode(null)}
                aria-label="Close install instructions"
                className="inline-flex h-7 w-7 items-center justify-center border border-white/30 text-white hover:bg-white hover:text-[#111111] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm">
              {guideMode === 'ios' ? (
                <div className="space-y-3">
                  <p className="text-[#555555]">
                    Install on your iPhone or iPad directly from Safari in two quick taps:
                  </p>
                  <ol className="space-y-2.5 border border-[#111111]/20 p-3.5">
                    <li className="flex items-center gap-2.5">
                      <Share className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden="true" />
                      <span>
                        1. Tap the <strong>Share</strong> button in your Safari toolbar.
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <PlusSquare className="h-4 w-4 shrink-0 text-[#111111]" aria-hidden="true" />
                      <span>
                        2. Scroll down and tap <strong>Add to Home Screen</strong>.
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[#555555]">
                    Install The Yumm Yumm on your phone or desktop for instant 1-tap ordering:
                  </p>
                  <ol className="space-y-2 border border-[#111111]/20 p-3.5 text-xs">
                    <li>
                      <strong>Desktop (Chrome / Edge):</strong> Click the{' '}
                      <strong>Install App</strong> icon in the address bar or browser menu.
                    </li>
                    <li>
                      <strong>Android (Chrome):</strong> Open the browser menu (⋮) and tap{' '}
                      <strong>Install App</strong> or <strong>Add to Home Screen</strong>.
                    </li>
                    <li>
                      <strong>iPhone / iPad (Safari):</strong> Tap <strong>Share</strong> →{' '}
                      <strong>Add to Home Screen</strong>.
                    </li>
                  </ol>

                  {inIframe && typeof window !== 'undefined' && (
                    <a
                      href={window.location.href}
                      target="_top"
                      rel="noopener noreferrer"
                      className="btn-tactile inline-flex w-full items-center justify-center gap-2 border border-[#111111] bg-white px-4 py-2.5 text-xs font-bold text-[#111111] hover:bg-[#111111] hover:text-white"
                    >
                      <span>Open Full Window to Trigger Browser Install</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}

                  {apkUrl && (
                    <button
                      type="button"
                      onClick={() => triggerApkDownload(apkUrl)}
                      className="btn-tactile inline-flex w-full items-center justify-center gap-2 border border-[#111111] bg-[#111111] px-4 py-2.5 text-xs font-bold text-white hover:bg-white hover:text-[#111111] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download Android App (.apk)</span>
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setGuideMode(null)}
                className="w-full bg-[#111111] text-white border border-[#111111] py-2.5 text-xs font-bold hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
