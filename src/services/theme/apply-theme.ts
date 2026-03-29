import type { ThemeMode } from '@/types/settings';

const THEME_ATTRIBUTE = 'data-webmd-theme';

// system 模式下要实时读媒体查询，保证跟系统切换时表现一致。
function resolveThemeMode(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// 入口页统一从这里下发主题，避免 popup 和 options 各写一套 document 操作。
export function applyThemeMode(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;

  const resolved = resolveThemeMode(mode);
  document.documentElement.setAttribute(THEME_ATTRIBUTE, resolved);
  document.documentElement.style.colorScheme = resolved;
}
