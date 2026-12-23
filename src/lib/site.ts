export const SITE = {
  name: 'Brad Fulford',
  email: 'hello@bradfulford.co.uk',
  github: 'https://github.com/braddf',
  repo: 'https://github.com/braddf/bdf-website',
  pdf: '/brad-fulford-cv.pdf',
  /** Fathom Analytics site ID. It is public; leave empty to load no analytics. */
  fathomId: 'PLRCIMME',
};

/** Nav links, in order. Draft routes stay out of the nav and sitemap and are noindex. */
export const ROUTES = [
  { path: '/work', label: 'Work', draft: true },
  { path: '/cv', label: 'CV', draft: false },
  { path: '/writing', label: 'Writing', draft: true },
  { path: '/contact', label: 'Contact', draft: false },
  { path: '/about', label: null, draft: true },
  { path: '/grid', label: null, draft: true },
] as const;

export function isDraft(pathname: string): boolean {
  return ROUTES.some(
    (r) => r.draft && (pathname === r.path || pathname.startsWith(`${r.path}/`)),
  );
}
