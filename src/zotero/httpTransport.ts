import type { HttpTransport } from "../net/http.ts";

/**
 * HttpTransport on Zotero.HTTP.request. Status handling and retries are done
 * by HttpClient, so Zotero's own 5xx retry is disabled and every status is
 * returned. Request bodies are not logged (they may hold an API key).
 */
export const zoteroHttpTransport: HttpTransport = {
  async request(req) {
    const xhr = await Zotero.HTTP.request(req.method, req.url, {
      body: req.body,
      headers: req.headers,
      timeout: req.timeoutMs,
      successCodes: false,
      errorDelayMax: 0,
      responseType: "text",
      logBodyLength: 0,
    });
    if (!xhr || xhr.status === 0) throw new Error("No response (offline?)");
    return {
      status: xhr.status,
      text: typeof xhr.responseText === "string" ? xhr.responseText : "",
      header: (name: string) => xhr.getResponseHeader(name),
    };
  },
};
