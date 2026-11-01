import { registerCaptureMessaging } from './capture';

chrome.runtime.onInstalled.addListener(() => {
  console.info('BibItNow MV3 installed');
});

registerCaptureMessaging();
