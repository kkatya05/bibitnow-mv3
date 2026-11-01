/**
 * Injected on demand using chrome.scripting.executeScript({ func }).
 *
 * IMPORTANT: Chrome serializes this function and evaluates it in the tab.
 * Keep all runtime values inside the function; external closures/imports
 * will not be available in the injected environment.
 */
export function captureAndSend(requestId: string, maxCharacters: number): void {
  const markup = document.documentElement?.outerHTML ?? '';
  const html = markup.slice(0, maxCharacters);

  void chrome.runtime.sendMessage({
    type: 'bibitnow/capture-result',
    requestId,
    snapshot: {
      title: document.title,
      url: location.href,
      html,
      truncated: markup.length > maxCharacters,
    },
  }).catch(() => {
    // The requesting popup might have been closed during collection.
  });
}
