import { storage } from "@/src/utils/storage";

const BASE_URL = process.env.EXPO_PUBLIC_BACKEND_URL || "";

export class ApiClient {
  private token: string | null = null;

  async setToken(t: string | null) {
    this.token = t;
    if (t) await storage.setItem("nabd_token", t);
    else await storage.removeItem("nabd_token");
  }

  async loadToken() {
    const t = await storage.getItem<string>("nabd_token", "");
    this.token = t || null;
    return this.token;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (this.token) h["Authorization"] = `Bearer ${this.token}`;
    return h;
  }

  async request<T = any>(path: string, options: RequestInit = {}): Promise<T> {
    const url = `${BASE_URL}/api${path}`;
    const res = await fetch(url, {
      ...options,
      headers: { ...this.headers(), ...(options.headers || {}) },
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(txt || `HTTP ${res.status}`);
    }
    return res.json();
  }

  get<T = any>(path: string) {
    return this.request<T>(path, { method: "GET" });
  }
  post<T = any>(path: string, body?: any) {
    return this.request<T>(path, { method: "POST", body: JSON.stringify(body || {}) });
  }
  del<T = any>(path: string) {
    return this.request<T>(path, { method: "DELETE" });
  }
  patch<T = any>(path: string, body?: any) {
    return this.request<T>(path, { method: "PATCH", body: JSON.stringify(body || {}) });
  }
  put<T = any>(path: string, body?: any) {
    return this.request<T>(path, { method: "PUT", body: JSON.stringify(body || {}) });
  }
}

export const api = new ApiClient();
