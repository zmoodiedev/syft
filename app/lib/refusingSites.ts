/**
 * Recipe sites that turn away our server every time, so there's no point making anyone wait for it.
 * They still work with Save to Syft and in the Android app, which read the page on the person's own
 * device. Each one refused twice in a row in January 2027. Sites that only refuse sometimes stay off
 * the list: we try those, and show the same help if it fails.
 */
export const REFUSING_SITES = [
  'cooking.nytimes.com', // needs a login
  // One publisher, which answers "payment required"
  'allrecipes.com',
  'bhg.com',
  'eatingwell.com',
  'foodandwine.com',
  'marthastewart.com',
  'seriouseats.com',
  'simplyrecipes.com',
  'southernliving.com',
  'thespruceeats.com',
  // Blogs that only let browsers in
  'ambitiouskitchen.com',
  'budgetbytes.com',
  'cookieandkate.com',
  'cookingclassy.com',
  'damndelicious.net',
  'gimmesomeoven.com',
  'halfbakedharvest.com',
  'justonecookbook.com',
  'sallysbakingaddiction.com',
  'twopeasandtheirpod.com',
];

export function refusesUs(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return REFUSING_SITES.some(site => host === site || host.endsWith(`.${site}`));
  } catch {
    return false;
  }
}
