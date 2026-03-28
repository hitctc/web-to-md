// 下载逻辑只在这里碰浏览器 API，便于上层服务保持框架无关。
export async function downloadMarkdownFile(fileName: string, content: string): Promise<void> {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    await chrome.downloads.download({
      url,
      filename: fileName,
      saveAs: true,
      conflictAction: 'uniquify',
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
