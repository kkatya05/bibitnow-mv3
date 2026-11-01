// MV3 service worker entry. Background tasks will be added incrementally.
chrome.runtime.onInstalled.addListener(() => {
  console.info('BibItNow MV3 installed');
});
