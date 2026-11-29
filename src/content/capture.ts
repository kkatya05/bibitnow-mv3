/**
 * On-demand collector injected with chrome.scripting.executeScript({ func }).
 * Keep all helpers local: Chrome serializes this function into the target tab.
 */
export async function captureAndSend(requestId: string, maxCharacters: number): Promise<void> {
  const markup = document.documentElement?.outerHTML ?? '';
  const snapshot: {
    title: string;
    url: string;
    html: string;
    truncated: boolean;
    metadataHtml?: string;
    metadataUrl?: string;
  } = {
    title: document.title,
    url: location.href,
    html: markup.slice(0, maxCharacters),
    truncated: markup.length > maxCharacters,
  };

  // Modern arXiv /html/ pages contain LaTeXML full text rather than the
  // citation_* meta tags provided by the corresponding /abs/ page.
  // Retrieve that page as a SAME-ORIGIN request from the active arXiv tab.
  // This adds no third-party service, API key, or extension host permission.
  try {
    const pageUrl = new URL(location.href);
    const arxivHost = pageUrl.hostname === 'arxiv.org' ||
      pageUrl.hostname === 'www.arxiv.org';
    const match = pageUrl.pathname.match(/^\/html\/(\d{4}\.\d{4,5}(?:v\d+)?)(?:\/|$)/i);
    if (arxivHost && match) {
      const abstractUrl = new URL(`/abs/${match[1]}`, pageUrl.origin).href;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5_000);
      try {
        const response = await fetch(abstractUrl, {
          credentials: 'same-origin',
          signal: controller.signal,
        });
        if (response.ok) {
          const abstractHtml = await response.text();
          // Avoid replacing the page capture with an empty/error response.
          if (abstractHtml && /<meta\b/i.test(abstractHtml)) {
            snapshot.metadataHtml = abstractHtml.slice(0, maxCharacters);
            snapshot.metadataUrl = abstractUrl;
          }
        }
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    // Offline / blocked / unavailable: use the originally captured page.
  }

  try {
    await chrome.runtime.sendMessage({
      type: 'bibitnow/capture-result',
      requestId,
      snapshot,
    });
  } catch {
    // The requesting popup may have been closed in the meantime.
  }
}
