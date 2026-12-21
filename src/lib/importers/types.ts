export interface ImportedChapter {
  title: string;
  paragraphs: string[];
}

export interface ImportedBook {
  title: string;
  chapters: ImportedChapter[];
  source: 'txt' | 'epub' | 'docx' | 'paste';
}

/** An import failure explained in Vietnamese, with a concrete way to recover. */
export class ImportError extends Error {
  constructor(
    public messageVi: string,
    public recoveryVi: string,
  ) {
    super(messageVi);
    this.name = 'ImportError';
  }
}
