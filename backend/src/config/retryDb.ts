import { logger } from "../lib/logger.js";

const RETRYABLE_CODES = new Set(["P1001", "P1008", "P1017"]);

const FORCE_RETRY_FAIL = process.env.FORCE_RETRY_FAIL === "true";

export async function withRetry<T>(
  fn: () => Promise<T>,
  label: string,
  maxAttempts = 3,
  baseDelayMs = 100,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      logger.info(
        { label, attempt, maxAttempts },
        `[retry] attempt ${attempt}/${maxAttempts} → ${label}`,
      );

      if (FORCE_RETRY_FAIL) {
        throw Object.assign(new Error("[TEST] forced DB failure"), {
          code: "P1001",
        }); // retryable
      }

      const result = await fn();

      logger.info(
        { label, attempt },
        `[retry] ✓ succeeded on attempt ${attempt}`,
      );
      return result;
    } catch (err: any) {
      lastError = err;

      const isRetryable = !err?.code || RETRYABLE_CODES.has(err.code);

      logger.warn(
        {
          label,
          attempt,
          maxAttempts,
          errCode: err?.code,
          errMsg: err?.message,
          retryable: isRetryable,
        },
        `[retry] ✗ attempt ${attempt}/${maxAttempts} failed — ${isRetryable ? "will retry" : "hard error, stopping"}`,
      );

      if (!isRetryable) throw err; // hard error — stop immediately

      if (attempt < maxAttempts) {
        const delay = baseDelayMs * 2 ** (attempt - 1); // 100ms, 200ms, 400ms
        logger.info(
          { label, delayMs: delay },
          `[retry] waiting ${delay}ms before next attempt`,
        );
        await new Promise((res) => setTimeout(res, delay));
      }
    }
  }

  logger.error(
    { label, maxAttempts },
    `[retry] ✗ all ${maxAttempts} attempts exhausted for → ${label}`,
  );
  throw lastError;
}
