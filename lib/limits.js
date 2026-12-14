/**
 * Input limits shared by the HTTP route, API handlers and model tools.
 * They keep local state and expensive text comparison bounded, especially
 * for import backups and very large recall submissions.
 */
export const MAX_BODY_BYTES = 5 * 1024 * 1024;
export const MAX_ARTICLES = 5000;
export const MAX_ARTICLE_CHARS = 200000;
export const MAX_RECALL_CHARS = 200000;
export const MAX_IMPORT_SESSIONS = 5000;

export function tooLong(value, max) {
  return typeof value === 'string' && value.length > max;
}
