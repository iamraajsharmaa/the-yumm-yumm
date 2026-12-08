import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalling: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
}

const listeners = new Set<(state: PWAState) => void>();
let initialized = false;

const currentState: PWAState = {
  deferredPrompt: null,
  isInstalling: false,
  isInstalled: false,
  isIOS: false,
  isAndroid: false,
};

function notifyListeners() {
  const snapshot = { ...currentState };
  listeners.forEach((cb) => cb(snapshot));
}

function initPWAListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  const userAgent = window.navigator.userAgent.toLowerCase();
  const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
  const isAndroidDevice = /android/.test(userAgent);

  currentState.isInstalled = isStandalone;
  currentState.isIOS = isIOSDevice;
  currentState.isAndroid = isAndroidDevice;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    currentState.deferredPrompt = e as BeforeInstallPromptEvent;
    currentState.isInstalling = false;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    currentState.isInstalled = true;
    currentState.isInstalling = false;
    currentState.deferredPrompt = null;
    notifyListeners();
  });

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', (ev) => {
      if (ev.matches) {
        currentState.isInstalled = true;
        currentState.isInstalling = false;
        currentState.deferredPrompt = null;
        notifyListeners();
      }
    });
  }
}

// Attach global beforeinstallprompt & appinstalled listeners immediately on page load
initPWAListeners();

export function usePWAInstall() {
  initPWAListeners();
  const [state, setState] = useState<PWAState>({ ...currentState });

  useEffect(() => {
    const sync = (next: PWAState) => setState(next);
    listeners.add(sync);
    sync({ ...currentState });
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    const promptEvent = currentState.deferredPrompt;
    if (!promptEvent) return false;

    currentState.isInstalling = true;
    notifyListeners();

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        currentState.isInstalled = true;
        currentState.isInstalling = false;
        currentState.deferredPrompt = null;
        notifyListeners();
        return true;
      }
      currentState.isInstalling = false;
      notifyListeners();
      return false;
    } catch {
      currentState.isInstalling = false;
      notifyListeners();
      return false;
    }
  };

  return {
    isInstallable: Boolean(state.deferredPrompt),
    isInstalling: state.isInstalling,
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    isAndroid: state.isAndroid,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
