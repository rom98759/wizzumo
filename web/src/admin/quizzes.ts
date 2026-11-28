import type { ValidationIssue } from '../../../shared/validation.ts';
import { LIMITS } from '../../../shared/validation.ts';
import { t } from '../i18n/fr.ts';

/** "Question 3 : message" — the author fixes problems by slide, never by JSON path. */
export function issueLines(issues: ValidationIssue[]): string[] {
  return issues.map(({ path, message }) => {
    const slide = /^questions\.(\d+)/.exec(path);
    if (slide) return `${t.admin.questionN(Number(slide[1]) + 1)} : ${message}`;
    if (path === 'title') return `${t.admin.titleLabel} : ${message}`;
    return message;
  });
}

export function copyTitle(title: string): string {
  const suffix = ` ${t.admin.copySuffix}`;
  return title.slice(0, LIMITS.title - suffix.length).trimEnd() + suffix;
}
