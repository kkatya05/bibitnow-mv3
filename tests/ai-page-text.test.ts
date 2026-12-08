// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AI_PAGE_TEXT_LIMIT, cleanPageText } from '../src/ai/page-text';

describe('AI page text preparation', () => {
  it('removes scripts, navigation, hidden content and common page chrome', () => {
    const text = cleanPageText(`
      <html><body>
        <nav>Menu</nav>
        <main>Title <b>and</b> abstract</main>
        <script>do not send this</script>
        <div hidden>hidden text</div>
        <div class="cookie-banner">cookie notice</div>
      </body></html>
    `);

    expect(text).toContain('Title and abstract');
    expect(text).not.toContain('Menu');
    expect(text).not.toContain('do not send');
    expect(text).not.toContain('hidden text');
    expect(text).not.toContain('cookie notice');
  });

  it('limits text to 5,000 characters', () => {
    expect(cleanPageText(`<body>${'x'.repeat(6_000)}</body>`)).toHaveLength(
      AI_PAGE_TEXT_LIMIT,
    );
  });

});
