// 这里只做最小后台壳接线，后续任务再补真实消息编排和持久化逻辑。
chrome.runtime.onInstalled.addListener(() => {
  console.info('[web-to-md] background ready');
});
