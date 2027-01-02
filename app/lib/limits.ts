// Daily caps on the AI tools, per account, on every plan. The server enforces them in
// lib/rate-limit.ts; the add-recipe page and pricing FAQ show them. Safe to import anywhere.
export const IMPORTS_PER_DAY = 50; // link imports, pasted text and TikTok captions together
export const SCANS_PER_DAY = 20;   // photo scans
export const PHOTOS_PER_DAY = 100; // photos added to recipes and profiles, uploaded or from other websites
