/** Why someone can report a recipe or a person. Shown in the form, and checked by the server. */
export const REPORT_REASONS = [
  { id: 'sexual', label: 'Nudity or sexual content' },
  { id: 'child', label: 'Puts a child at risk' },
  { id: 'violence', label: 'Violence or gore' },
  { id: 'hate', label: 'Hate or harassment' },
  { id: 'spam', label: 'Spam or a scam' },
  { id: 'other', label: 'Something else' },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]['id'];
export type ReportKind = 'recipe' | 'share' | 'user';
export const REPORT_DETAILS_MAX = 500;

export const isReportReason = (v: unknown): v is ReportReason => REPORT_REASONS.some(r => r.id === v);
export const reasonLabel = (id: string) => REPORT_REASONS.find(r => r.id === id)?.label ?? id;
