const FALLBACK_PATH = "/";
const MAX_DECODE_PASSES = 5;

/**
 * ログイン・ログアウト後の戻り先を、同じサイト内のパスだけに限る。
 *
 * 返り値は必ず "/" 1つで始まる相対パス (パス + クエリ + ハッシュ)。
 * 少しでも外部に出る余地がある値は "/" に落とす。
 *
 * @param value - クエリなどから受け取った信頼できない値
 * @param origin - 自サイトの origin。Auth.js は失敗時に同じサイトの絶対 URL を
 *   callbackUrl に付けて戻すため、渡された場合だけ同一 origin の絶対 URL も許す
 */
export function getSafeCallbackPath(value: unknown, origin?: string): string {
  if (typeof value !== "string" || !value) return FALLBACK_PATH;

  try {
    const base = new URL(origin ?? "http://localhost").origin;

    let target = value;
    if (!value.startsWith("/")) {
      if (!origin || !/^https?:\/\//i.test(value)) return FALLBACK_PATH;
      if (hasUnsafeChars(value)) return FALLBACK_PATH;
      const url = new URL(value);
      if (url.origin !== base) return FALLBACK_PATH;
      target = url.pathname + url.search + url.hash;
    }

    // Check the raw value and every decoded form of it, so that neither
    // "/%2Fhost" nor a doubly encoded variant can slip through.
    let current = target;
    for (let pass = 0; pass < MAX_DECODE_PASSES; pass++) {
      if (!isLocalPath(current, base)) return FALLBACK_PATH;
      const decoded = decodeURIComponent(current);
      if (decoded === current) {
        const url = new URL(target, base);
        return url.pathname + url.search + url.hash;
      }
      current = decoded;
    }
  } catch {
    // Malformed URL or percent-encoding
  }
  return FALLBACK_PATH;
}

/** Browsers strip control characters and treat "\" as "/" when parsing URLs. */
function hasUnsafeChars(value: string): boolean {
  return /[\u0000-\u0020\u007f\\]/.test(value);
}

function isLocalPath(path: string, base: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//")) return false;
  if (hasUnsafeChars(path)) return false;
  // "/a/..//host" normalizes to "//host", so check the normalized path too.
  const url = new URL(path, base);
  return url.origin === base && !url.pathname.startsWith("//");
}
