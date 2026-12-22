import { App, type AppInfo } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

export interface PlatformSnapshot {
  platform: string;
  isNative: boolean;
  appInfo: AppInfo | null;
}

export async function triggerHapticFeedback(
  style: ImpactStyle = ImpactStyle.Medium,
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }
  await Haptics.impact({ style });
  return true;
}

export async function configureNativeStatusBar(darkMode: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  try {
    await StatusBar.setStyle({ style: darkMode ? Style.Dark : Style.Light });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // Ignore on platforms or webviews where StatusBar API is unavailable
  }
}

export async function getPlatformSnapshot(): Promise<PlatformSnapshot> {
  const isNative = Capacitor.isNativePlatform();
  const platform = Capacitor.getPlatform();
  let appInfo: AppInfo | null = null;

  if (isNative) {
    try {
      appInfo = await App.getInfo();
    } catch {
      appInfo = null;
    }
  }

  return {
    platform,
    isNative,
    appInfo,
  };
}
