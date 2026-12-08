# AI metadata fallback

This module implements the optional BYOK fallback for incomplete bibliography metadata.

- `page-text.ts` removes scripts, navigation, hidden content and common page chrome, then limits the text to 5,000 characters. The source URL is not sent to the provider.
- `ai-client.ts` calls OpenAI Responses API or Anthropic Messages API with strict JSON Schema output and a 20-second timeout. The OpenAI request sets `store: false`.
- `metadata-schema.ts` validates and normalizes untrusted model output against `src/core/types.ts` (`Metadata`).
- `fallback.ts` invokes a model only when fewer than four useful bibliographic fields were extracted, checks the optional Chrome host permission, preserves existing values and fills only absent fields.
- The popup runs Crossref enrichment after AI, allowing a DOI recovered by the AI to be checked by Crossref.

AI fallback is off by default. Enabling it in Options is an explicit choice to send up to 5,000 characters of cleaned page text to the selected provider. The page URL is not sent. The API key remains in `chrome.storage.local`; Chrome storage is not encrypted, and the key is sent only in the selected provider's authentication header. The key is never sent to Crossref and is never logged by this extension.

Provider model IDs are constants in `ai-client.ts` and should be checked against provider lifecycle documentation periodically.
