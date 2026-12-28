export function firstHeader(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }
  return value?.trim() ?? "";
}

export function defaultUserIdFromParts(query: unknown, header: string | string[] | undefined): string | undefined {
  if (query && typeof query === "object" && "user_id" in query) {
    const value = (query as { user_id?: unknown }).user_id;
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  const fromHeader = firstHeader(header);
  return fromHeader.length > 0 ? fromHeader : undefined;
}

export function resolveUserId(arg: string | undefined, defaultUserId: string | undefined): string | undefined {
  const fromArg = arg?.trim();
  if (fromArg) {
    return fromArg;
  }
  const fromDefault = defaultUserId?.trim();
  return fromDefault ? fromDefault : undefined;
}
