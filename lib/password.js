const RULES = [
  ['8+ characters', (p) => p.length >= 8],
  ['an uppercase letter', (p) => /[A-Z]/.test(p)],
  ['a lowercase letter', (p) => /[a-z]/.test(p)],
  ['a number', (p) => /[0-9]/.test(p)],
  ['a symbol like ! or @', (p) => /[^A-Za-z0-9]/.test(p)],
];

export const PASSWORD_HINT = '8+ characters with letters, numbers and a symbol';

/** Why a password is too weak, or null. The main app checks with the same rule. */
export function passwordProblem(password) {
  const missing = RULES.filter(([, passes]) => !passes(password || '')).map(([label]) => label);
  const longEnough = (password || '').length >= 8;
  if (longEnough && missing.length <= 1) return null;
  return `Password is not strong enough. Missing: ${missing.join(', ')}`;
}
