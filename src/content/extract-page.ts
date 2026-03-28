// 这里先返回最基础的页面快照，确保 popup 后续可以拿到抽取入口。
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== 'extract-page') return;

  sendResponse({
    title: document.title,
    url: location.href,
    html: document.body?.innerHTML ?? '',
  });
});
