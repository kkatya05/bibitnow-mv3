export type CitationType = 'article' | 'inproceedings' | 'book' | 'misc';

/** Initial draft contract; review with all three contributors before relying on it. */
export interface Metadata {
  title: string;
  authors: string[];
  year?: number;
  journal?: string;
  booktitle?: string;
  volume?: string;
  pages?: string;
  doi?: string;
  url?: string;
  type?: CitationType;
}
