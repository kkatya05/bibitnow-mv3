import './style.css';

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Popup mount point missing');

app.innerHTML = `
  <h1>BibItNow MV3</h1>
  <p>Initial extension scaffold. Citation extraction is not implemented yet.</p>
  <button id="inspect" type="button">Inspect current page</button>
  <pre id="result" role="status">Ready</pre>
`;

const result = document.querySelector<HTMLElement>('#result');
document.querySelector<HTMLButtonElement>('#inspect')?.addEventListener('click', async () => {
  if (!result) return;
  result.textContent = 'Reading page…';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab.id) throw new Error('No active tab available');
    const responses = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({ title: document.title, url: location.href }),
    });
    result.textContent = JSON.stringify(responses[0]?.result ?? null, null, 2);
  } catch (error) {
    result.textContent = `Unable to inspect this page: ${String(error)}`;
  }
});
