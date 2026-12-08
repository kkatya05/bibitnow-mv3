import { describe, expect, it } from 'vitest';
import type { AiExtractionContext } from '../src/ai/types';
import { buildAiUserPrompt, AI_EXTRACTION_INSTRUCTIONS } from '../src/ai/extraction/prompt';

const context: AiExtractionContext = {
  pageTitle: 'Attention Is All You Need',
  pageUrl: 'https://arxiv.org/abs/1706.03762',
  pageText: 'A paper submitted to arXiv in 2017. DOI: 10.48550/arXiv.1706.03762',
  extracted: {
    title: 'Attention Is All You Need',
    authors: ['Ashish Vaswani', 'Noam Shazeer'],
    year: 2017,
    doi: '10.48550/arXiv.1706.03762',
    type: 'misc',
  },
};

describe('AI metadata recovery prompt', () => {
  it('lists every missing publication field rather than asking only for the DOI', () => {
    const prompt = buildAiUserPrompt(context);
    expect(prompt).toContain('journal OR booktitle (publication venue)');
    expect(prompt).toContain('volume');
    expect(prompt).toContain('issue');
    expect(prompt).toContain('pages');
    expect(prompt).toContain('publisher');
    expect(prompt).toContain('publication type');
    expect(prompt).toContain('Do not return only the DOI');
  });

  it('allows exact-match bibliographic knowledge and requires inferred-field marking', () => {
    expect(AI_EXTRACTION_INSTRUCTIONS).toContain('MAY use reliable learned bibliographic knowledge');
    expect(AI_EXTRACTION_INSTRUCTIONS).toContain('listed in inferredFields');
    expect(AI_EXTRACTION_INSTRUCTIONS).toContain('proceedings title, or repository');
    expect(AI_EXTRACTION_INSTRUCTIONS).toContain('arXiv is a repository/preprint server');
  });
});
