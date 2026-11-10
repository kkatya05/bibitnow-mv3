# Metadata extraction

`extract(doc, url?)` and `extractFromHtml(html, url)` return `Metadata` (see `../types.ts`).

Per field the priority is: Highwire `citation_*` → Dublin Core `dc.*` → OpenGraph `og:*` (`meta.ts`), then JSON-LD (`jsonld.ts`) fills the gaps, then `<title>` and the page URL. Site-specific adapters (planned) go next to these files. Do not copy upstream source until its license has been verified.
