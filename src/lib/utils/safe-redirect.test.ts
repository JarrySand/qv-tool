import { describe, it, expect } from "vitest";
import { getSafeCallbackPath } from "./safe-redirect";

const ORIGIN = "https://app.example.com";

describe("getSafeCallbackPath", () => {
  it.each([
    "/",
    "/events/my-event",
    "/events/my-event/vote?token=3f0c9a52-8f7e-4c1c-9d3b-0a1b2c3d4e5f",
    "/events/my-event?openExternalBrowser=1#top",
    "/auth/signin?callbackUrl=%2Fevents%2Fmy-event%2Fvote%3Ftoken%3Dabc&provider=discord",
  ])("サイト内のパスはそのまま返す: %s", (value) => {
    expect(getSafeCallbackPath(value)).toBe(value);
    expect(getSafeCallbackPath(value, ORIGIN)).toBe(value);
  });

  it("同一 origin の絶対 URL は相対パスにして返す", () => {
    expect(
      getSafeCallbackPath(`${ORIGIN}/events/my-event/vote?token=abc`, ORIGIN)
    ).toBe("/events/my-event/vote?token=abc");
    expect(getSafeCallbackPath(ORIGIN, ORIGIN)).toBe("/");
  });

  it("origin が分からなければ絶対 URL は通さない", () => {
    expect(getSafeCallbackPath(`${ORIGIN}/events/a`)).toBe("/");
  });

  it.each([
    ["別ドメイン", "https://other.example.net/x"],
    ["別ポート", "https://app.example.com:8443/x"],
    ["別スキーム", "http://app.example.com/x"],
    ["子のサブドメイン", "https://sub.app.example.com/x"],
    ["親ドメイン", "https://example.com/x"],
    ["前方一致の偽装", "https://app.example.com.other.example.net/x"],
    ["ユーザー情報の偽装", "https://app.example.com@other.example.net/x"],
    ["プロトコル相対", "//other.example.net"],
    ["スラッシュ3つ", "///other.example.net"],
    ["バックスラッシュ", "/\\other.example.net"],
    ["バックスラッシュ2つ", "\\\\other.example.net"],
    ["絶対 URL 内のバックスラッシュ", "https:\\\\other.example.net"],
    ["スラッシュなしの絶対 URL", "https:other.example.net"],
    ["javascript:", "javascript:alert(1)"],
    ["大文字混じりの javascript:", "JaVaScRiPt:alert(1)"],
    ["data:", "data:text/html,x"],
    ["タブ入り", "/\t/other.example.net"],
    ["改行入り", "/\n/other.example.net"],
    ["先頭の空白", " //other.example.net"],
    ["エンコードした //", "/%2Fother.example.net"],
    ["全体をエンコード", "%2F%2Fother.example.net"],
    ["エンコードした /\\", "/%5Cother.example.net"],
    ["二重エンコード", "/%252Fother.example.net"],
    ["エンコードしたタブ", "/%09/other.example.net"],
    ["エンコードした絶対 URL", "https%3A%2F%2Fother.example.net"],
    ["正規化で // になるパス", "/a/..//other.example.net"],
    ["ドットの正規化", "/.//other.example.net"],
    ["エンコードしたドット", "/%2e%2e%2f%2fother.example.net"],
    [
      "同一 origin の絶対 URL の //",
      "https://app.example.com//other.example.net",
    ],
    ["過剰な多重エンコード", "/%2525252525252Fother.example.net"],
    ["壊れたエンコード", "/events/%E0%A4%A"],
    ["先頭がスラッシュでない相対パス", "events/a"],
    ["空文字", ""],
  ])("%s は / に戻す", (_label, value) => {
    expect(getSafeCallbackPath(value, ORIGIN)).toBe("/");
    expect(getSafeCallbackPath(value)).toBe("/");
  });

  it.each([[undefined], [null], [["/events/a", "//other.example.net"]], [1]])(
    "文字列でない値は / に戻す: %j",
    (value) => {
      expect(getSafeCallbackPath(value, ORIGIN)).toBe("/");
    }
  );
});
