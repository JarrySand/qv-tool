import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
};

// PostgreSQLコネクションプールを作成
// 100人同時アクセス想定: submitVote が 1 投票あたり 5+ クエリを直列実行
// するため max=3 だと即詰まる。Vercel x Neon の推奨は Neon Pooler (pgbouncer
// 経由の URL `?pgbouncer=true`) を使い、pool max は Lambda インスタンス
// あたり 10〜15 程度。
const pool =
  globalForPrisma.pool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 10000,
    // Neon (無料プラン) は約5分アイドルでコンピュートを scale-to-zero する。
    // 久しぶりの最初のリクエストはコンピュート起動 (コールドスタート) を待つ
    // 必要があり、5秒だと "Connection terminated due to connection timeout"
    // になる。起動待ちに余裕を持たせる (Vercel の maxDuration は 30s)。
    connectionTimeoutMillis: 15000,
    // アイドルソケットが中間で切られて "Connection terminated unexpectedly"
    // になるのを軽減する。
    keepAlive: true,
  });

// scale-to-zero でサスペンドされたコンピュートのアイドル接続が切られると、
// pg はプール上のアイドルクライアントに 'error' を emit する。リスナーが
// 無いとプロセスがクラッシュし得るので握りつぶす (pg は該当クライアントを
// プールから自動で破棄し、次回は新しい接続が張られる)。
if (!globalForPrisma.pool) {
  pool.on("error", (err) => {
    console.error("[pg pool] idle client error:", err.message);
  });
}

// Prismaアダプターを作成
const adapter = new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

globalForPrisma.prisma = prisma;
globalForPrisma.pool = pool;

export default prisma;
