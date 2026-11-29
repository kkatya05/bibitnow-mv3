# Metadata extraction

`extract(doc, url?)` and `extractFromHtml(html, url)` return `Metadata` (see `../types.ts`).

## Resolution order

1. Generic Highwire, Dublin Core and OpenGraph metadata (`meta.ts`).
2. A host-routed adapter for arXiv, ACM Digital Library, Google Scholar, IEEE Xplore, ScienceDirect or SpringerLink (`sites.ts`). It supports publisher-specific aliases and DOM fallbacks.
3. Schema.org Article/ScholarlyArticle JSON-LD (`jsonld.ts`).
4. The document title and canonical/page URL.

The first non-empty value for each field wins. Site adapters are local-only: they parse the supplied document and never make network requests. Add a host only with an offline fixture and manually reviewed expected metadata. Do not copy upstream source until its license has been verified.
