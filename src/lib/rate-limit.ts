interface RateLimitEntry {
  timestamps: number[];
}

const store = new Map<string, RateLimitEntry>();

export interface RateLimitConfig {
  windowMs: number;
  max: number;
  message?: string;
  keyPrefix?: string;
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
}

export interface RateLimitResult {
  success: boolean;
  info?: RateLimitInfo;
  response?: Response;
}

/**
 * Crée un limiteur de taux en mémoire (fenêtre glissante).
 * À usage unique par instance de serveur. Pour du multi-instance (production),
 * remplacer ce store par Redis / Upstash / KV.
 */
export function createRateLimiter(config: RateLimitConfig) {
  const { windowMs, max, message = "Trop de requêtes, veuillez réessayer plus tard.", keyPrefix = "rl" } = config;

  return async function limit(
    req: Request,
    customKey?: string
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - windowMs;
    const key = customKey || `${keyPrefix}:${extractIp(req)}`;

    let entry = store.get(key);
    if (!entry) {
      entry = { timestamps: [] };
      store.set(key, entry);
    }

    entry.timestamps = entry.timestamps.filter((t) => t > windowStart);

    if (entry.timestamps.length >= max) {
      const reset = entry.timestamps[0] + windowMs;
      return {
        success: false,
        info: { limit: max, remaining: 0, reset },
        response: new Response(
          JSON.stringify({ error: message }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": String(Math.ceil((reset - now) / 1000)),
            },
          }
        ),
      };
    }

    entry.timestamps.push(now);
    return {
      success: true,
      info: { limit: max, remaining: max - entry.timestamps.length, reset: now + windowMs },
    };
  };
}

export function extractIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") || "unknown";
}
