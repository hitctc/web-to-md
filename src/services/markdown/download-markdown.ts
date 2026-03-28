function hasChromeDownloadsApi(): boolean {
  return typeof chrome !== 'undefined' && typeof chrome.downloads?.download === 'function';
}

function hasBrowserFallback(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  );
}

function createMarkdownBlobUrl(content: string): { url: string; revoke: () => void } {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Markdown download is unavailable: Blob URL support is missing.');
  }

  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  return {
    url,
    revoke: () => URL.revokeObjectURL(url),
  };
}

async function downloadWithChromeApi(fileName: string, url: string): Promise<void> {
  await chrome.downloads.download({
    url,
    filename: fileName,
    saveAs: true,
    conflictAction: 'uniquify',
  });
}

async function downloadWithBrowserFallback(fileName: string, url: string): Promise<void> {
  if (typeof document === 'undefined') {
    throw new Error('Markdown download is unavailable: no browser DOM is present.');
  }

  const anchor = document.createElement('a');
  const mountTarget = document.body ?? document.documentElement;

  if (!mountTarget) {
    throw new Error('Markdown download is unavailable: no mount target exists for the browser fallback.');
  }

  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  mountTarget.appendChild(anchor);

  try {
    anchor.click();
  } finally {
    anchor.remove();
  }
}

// 下载逻辑只在这里碰运行时能力，先走扩展 API，退化到浏览器锚点下载，最后再明确报错。
export async function downloadMarkdownFile(fileName: string, content: string): Promise<void> {
  if (!hasChromeDownloadsApi() && !hasBrowserFallback()) {
    throw new Error(
      'Markdown download is unavailable: neither chrome.downloads nor a browser DOM fallback is present.',
    );
  }

  const { url, revoke } = createMarkdownBlobUrl(content);

  try {
    if (hasChromeDownloadsApi()) {
      try {
        await downloadWithChromeApi(fileName, url);
        return;
      } catch (error) {
        if (!hasBrowserFallback()) {
          throw error instanceof Error
            ? error
            : new Error('Markdown download failed through chrome.downloads.');
        }
      }
    }

    await downloadWithBrowserFallback(fileName, url);
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }

    throw new Error('Markdown download failed.');
  } finally {
    setTimeout(revoke, 1000);
  }
}
