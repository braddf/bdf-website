import { execSync } from 'node:child_process';

/** Short commit hash of the build. Vercel provides it; locally we ask git. */
export function revision(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  if (sha) return sha.slice(0, 7);
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'unreleased';
  }
}
