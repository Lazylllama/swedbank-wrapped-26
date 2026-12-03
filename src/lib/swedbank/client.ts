/**
 * Minimal TypeScript port of the HTTP layer in walle89/SwedbankJson
 * (src/Auth/AbstractAuth.php). Server side only: holds the bank session
 * cookies in memory and never writes them anywhere.
 */

export const BASE_URI = "https://auth.api.swedbank.se/TDE_DAP_Portal_REST_WEB/api/v5/";
export const ENDPOINT_TERMINATE = "identification/logout";

export interface AppInfo {
  appID: string;
  useragent: string;
}

export class SwedbankApiError extends Error {
  constructor(
    public status: number,
    public endpoint: string,
    public body: string,
  ) {
    super(`Swedbank svarade ${status} på ${endpoint.split("?")[0]}`);
  }
}

type Fetch = typeof fetch;

export class SwedbankClient {
  private cookies = new Map<string, string>();
  readonly authorization: string;

  constructor(
    readonly app: AppInfo,
    private fetchImpl: Fetch = fetch,
  ) {
    // base64("{appID}:{UUIDv4 uppercased}"), same as genAuthorizationKey()
    this.authorization = Buffer.from(`${app.appID}:${crypto.randomUUID().toUpperCase()}`).toString("base64");
  }

  /** Resolve an endpoint or a `links.*.uri` value against the API base. */
  static resolve(endpoint: string): string {
    if (/^https:\/\//.test(endpoint)) return endpoint;
    if (endpoint.startsWith("/")) return new URL(endpoint, "https://auth.api.swedbank.se").toString();
    return new URL(endpoint, BASE_URI).toString();
  }

  private cookieHeader() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  private storeCookies(res: Response) {
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const [pair, ...attrs] = line.split(";");
      const eq = pair.indexOf("=");
      if (eq < 1) continue;
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      const expired = attrs.some((a) => {
        const [k, v] = a.split("=").map((x) => x?.trim());
        if (/^max-age$/i.test(k)) return Number(v) <= 0;
        if (/^expires$/i.test(k)) return Date.parse(v) < Date.now();
        return false;
      });
      if (!value || expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async request(method: "GET" | "POST" | "PUT" | "DELETE", endpoint: string, opts: { body?: unknown; binary?: boolean } = {}) {
    const headers: Record<string, string> = {
      Authorization: this.authorization,
      Accept: "*/*",
      "Accept-Language": "sv-se",
      "User-Agent": this.app.useragent,
      "X-Client": this.app.useragent,
    };
    const cookie = this.cookieHeader();
    if (cookie) headers.Cookie = cookie;
    if (opts.body !== undefined) headers["Content-Type"] = "application/json; charset=UTF-8";

    const res = await this.fetchImpl(SwedbankClient.resolve(endpoint), {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      redirect: "follow",
      cache: "no-store",
    });
    this.storeCookies(res);
    if (!res.ok) throw new SwedbankApiError(res.status, endpoint, (await res.text()).slice(0, 500));
    if (opts.binary) return new Uint8Array(await res.arrayBuffer());
    const type = res.headers.get("content-type") ?? "";
    const text = await res.text();
    if (type.includes("json") || /^[\[{]/.test(text.trim())) {
      try {
        return JSON.parse(text) as unknown;
      } catch {}
    }
    return text;
  }

  get<T = unknown>(endpoint: string) {
    return this.request("GET", endpoint) as Promise<T>;
  }
  post<T = unknown>(endpoint: string, body?: unknown) {
    return this.request("POST", endpoint, { body }) as Promise<T>;
  }
  put<T = unknown>(endpoint: string) {
    return this.request("PUT", endpoint) as Promise<T>;
  }
  async image(endpoint: string) {
    return (await this.request("GET", endpoint, { binary: true })) as Uint8Array;
  }

  /** PUT identification/logout and forget all cookies. Never throws. */
  async terminate() {
    try {
      await this.put(ENDPOINT_TERMINATE);
    } catch {}
    this.cookies.clear();
  }
}
