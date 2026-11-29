/**
 * Disjoncteur pour les services extérieurs (FNE, SMS, Telegram, Google…).
 * Après plusieurs échecs, on arrête d'appeler le service pendant un moment (circuit « ouvert ») :
 * les envois attendent dans la file, l'application ne ralentit pas et ne se bloque pas.
 * Puis un essai est retenté (« mi-ouvert ») ; s'il réussit, le circuit se referme.
 */
export type BreakerState = "ferme" | "ouvert" | "mi-ouvert";

export class BreakerOpenError extends Error {
  constructor(readonly service: string) {
    super(`Service « ${service} » momentanément indisponible (disjoncteur ouvert).`);
  }
}

export class CircuitBreaker {
  state: BreakerState = "ferme";
  failures = 0;
  openedAt = 0;
  lastError?: string;

  constructor(
    readonly name: string,
    readonly opts: { failures: number; cooldownMs: number; timeoutMs: number } = { failures: 3, cooldownMs: 60_000, timeoutMs: 10_000 },
    private readonly clock: () => number = Date.now,
  ) {}

  async call<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === "ouvert") {
      if (this.clock() - this.openedAt < this.opts.cooldownMs) throw new BreakerOpenError(this.name);
      this.state = "mi-ouvert";
    }
    try {
      const out = await withTimeout(fn(), this.opts.timeoutMs, this.name);
      this.state = "ferme";
      this.failures = 0;
      return out;
    } catch (e) {
      this.failures++;
      this.lastError = e instanceof Error ? e.message : String(e);
      if (this.state === "mi-ouvert" || this.failures >= this.opts.failures) {
        this.state = "ouvert";
        this.openedAt = this.clock();
      }
      throw e;
    }
  }

  snapshot() {
    return { name: this.name, state: this.state, failures: this.failures, lastError: this.lastError };
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, name: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`« ${name} » n'a pas répondu en ${ms} ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}
