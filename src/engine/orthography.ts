// Moved to the @1irani/negar package (packages/core); re-exported so engine imports stay unchanged.
export * from '../../packages/core/src/orthography';

/** A learned reading of "<word> ye" with the article: dafeye → دفعه یه. */
export const isArticleReading = (key: string, value: string): boolean => key.endsWith('ye') && /\sیه$/.test(value);
