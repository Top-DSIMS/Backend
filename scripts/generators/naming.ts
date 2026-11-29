/** kebab-case from PascalCase or camelCase */
export function toKebabCase(input: string): string {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/_/g, '-')
    .toLowerCase();
}

export function toCamelCase(input: string): string {
  const s = input.replace(/[-_]/g, ' ');
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return input;
  return (
    parts[0]!.toLowerCase() +
    parts
      .slice(1)
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
      .join('')
  );
}

export function toPascalCase(input: string): string {
  return input
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

/** Naive English plural; preserves PascalCase when input starts with uppercase */
export function naivePluralize(word: string): string {
  const w = word.toLowerCase();
  let pluralLower: string;
  if (
    w.endsWith('s') ||
    w.endsWith('x') ||
    w.endsWith('ch') ||
    w.endsWith('sh')
  )
    pluralLower = w + 'es';
  else if (
    w.endsWith('y') &&
    w.length > 1 &&
    !'aeiou'.includes(w[w.length - 2]!)
  )
    pluralLower = w.slice(0, -1) + 'ies';
  else pluralLower = w + 's';

  if (word.length > 0 && word.charAt(0) === word.charAt(0).toUpperCase())
    return pluralLower.charAt(0).toUpperCase() + pluralLower.slice(1);
  return pluralLower;
}

export function pluralKebabFromFileBase(
  fileBase: string,
  override?: string,
): string {
  if (override?.trim()) return override.trim().toLowerCase();
  const parts = fileBase.split('-').filter(Boolean);
  if (parts.length === 0) return fileBase;
  const last = naivePluralize(parts[parts.length - 1]!);
  return [...parts.slice(0, -1), last].join('-');
}

/** Prisma client delegate key: Pascal model -> camelCase */
export function prismaDelegateKey(modelName: string): string {
  return modelName.charAt(0).toLowerCase() + modelName.slice(1);
}
