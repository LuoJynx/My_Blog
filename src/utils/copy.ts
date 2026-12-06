/**
 * 极简文案插值：把 `{key}` 换成对应值。
 * 没提供的占位符原样保留，便于发现拼错。
 */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  );
}
