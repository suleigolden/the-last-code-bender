/** Every new CodeBender name ends with this, e.g. Golden -> GoldenCodeBender. */
export const HANDLE_SUFFIX = 'CodeBender';
export const MAX_HANDLE_LENGTH = 32;
export const MAX_NAME_LENGTH = MAX_HANDLE_LENGTH - HANDLE_SUFFIX.length;

/** Disciplines a new CodeBender can register under. All share the same name ending. */
export const REGISTRATION_DISCIPLINE_SUFFIX: Record<string, string> = {
  Frontend: HANDLE_SUFFIX,
  Backend: HANDLE_SUFFIX,
  FullStack: HANDLE_SUFFIX,
  Security: HANDLE_SUFFIX,
  AI: HANDLE_SUFFIX,
  DevOps: HANDLE_SUFFIX,
};

export function disciplineSuffix(discipline: string | undefined): string {
  return (discipline && REGISTRATION_DISCIPLINE_SUFFIX[discipline]) || '';
}

/** Strip the CodeBender ending if the user typed or pasted it, so the input stays "name only". */
export function handlePrefixOnly(raw: string, suffix: string = HANDLE_SUFFIX): string {
  const t = raw.trim();
  if (suffix && t.toLowerCase().endsWith(suffix.toLowerCase()) && t.length > suffix.length) {
    return t.slice(0, -suffix.length).trim();
  }
  return t;
}

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** golden -> GoldenCodeBender. Empty input gives an empty string. */
export function composeCodeBenderHandle(name: string): string {
  const base = capitalize(handlePrefixOnly(name));
  return base ? `${base}${HANDLE_SUFFIX}` : '';
}

/** Why a typed name can't be used, or null when it is fine. */
export function validateNamePart(name: string): string | null {
  const base = handlePrefixOnly(name);
  if (!base) return 'Type a name';
  if (!/^[a-zA-Z0-9_-]+$/.test(base)) return 'Only letters, numbers, hyphens and underscores';
  if (base.length + HANDLE_SUFFIX.length < 3) return 'Name is too short';
  if (base.length > MAX_NAME_LENGTH) return `Too long. Use at most ${MAX_NAME_LENGTH} characters before ${HANDLE_SUFFIX}`;
  return null;
}

/** Full rank handle: capitalised name + CodeBender. */
export function composeRankHandle(handleBase: string, discipline: string | undefined): string {
  return disciplineSuffix(discipline) ? composeCodeBenderHandle(handleBase) : handleBase.trim();
}
