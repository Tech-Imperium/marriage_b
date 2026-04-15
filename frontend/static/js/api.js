// Simple API helper (same-origin when served by backend)

const Api = {
  async request(path, { method = "GET", body, headers = {} } = {}) {
    const token = UserSession.getToken?.();
    const resp = await fetch(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const isJson = (resp.headers.get("content-type") || "").includes("application/json");
    const data = isJson ? await resp.json() : await resp.text();

    if (!resp.ok) {
      const msg = (data && data.detail) || (typeof data === "string" ? data : null) || "Request failed";
      throw new Error(msg);
    }
    return data;
  },
};

