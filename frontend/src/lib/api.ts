import type { AttachmentType } from "../types";

declare global {
  interface Window {
    /**
     * Sobrescreve VITE_API_URL sem rebuild: no `dist/index.html`, antes do script do app:
     * `<script>window.__ORCAMENTO_API_URL__ = "https://api.example.com/";</script>`
     */
    __ORCAMENTO_API_URL__?: string;
  }
}

/**
 * Base da API. Importante: `??` nao substitui string vazia — no build da Hostinger, se VITE_API_URL
 * vier "", o fetch iria para o mesmo host do frontend (404). Usar fallback com trim.
 *
 * Em producao, se o build na VPS usou `VITE_API_URL=http://127.0.0.1:3001`, o browser tenta
 * o computador do utilizador (upload falha). Use `window.__ORCAMENTO_API_URL__` ou rebuild com URL publica.
 */
const viteEnvUrl = import.meta.env.VITE_API_URL;
// Sem VITE_API_URL nem override, usa a API local de desenvolvimento.
const DEFAULT_API = "http://localhost:3001";

function normalizeApiBase(url: string): string {
  return url.trim().replace(/\/$/, "");
}

function resolveApiUrl(): string {
  if (typeof window !== "undefined") {
    const override = window.__ORCAMENTO_API_URL__;
    if (typeof override === "string" && override.trim() !== "") {
      return normalizeApiBase(override);
    }
  }
  if (typeof viteEnvUrl === "string" && viteEnvUrl.trim() !== "") {
    return normalizeApiBase(viteEnvUrl);
  }
  return DEFAULT_API;
}

export const API_URL = resolveApiUrl();
export const TOKEN_KEY = "orcamento_token";

export function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

/** Para FormData: nao definir Content-Type (o browser define boundary). */
export function authHeadersMultipart(token: string) {
  return {
    Authorization: `Bearer ${token}`,
  };
}

/** Para GET/DELETE ou POST sem corpo: sem Content-Type JSON (Fastify rejeita corpo vazio com application/json). */
export function authHeadersBearer(token: string) {
  return {
    Authorization: `Bearer ${token}`,
  };
}

function attachmentFormData(type: AttachmentType, file: File): FormData {
  const form = new FormData();
  form.append("attachmentType", type);
  form.append("file", file);
  return form;
}

/**
 * POST multipart do anexo. Ordem: rota curta primeiro (menos sensivel a proxies/CDN),
 * depois canonicas. Se uma URL falhar na rede, tenta a seguinte (novo FormData por tentativa).
 */
export async function fetchQuoteAttachmentUpload(
  token: string,
  quoteId: string,
  type: AttachmentType,
  file: File,
): Promise<Response> {
  const headers = authHeadersMultipart(token);
  const urls = [
    `${API_URL}/quote-upload/${quoteId}`,
    `${API_URL}/quotes/${quoteId}/upload`,
    `${API_URL}/quotes/${quoteId}/attachments/upload`,
  ];
  const fetchOpts = { method: "POST" as const, headers, mode: "cors" as const, cache: "no-store" as const };
  let last: Response | undefined;
  for (const url of urls) {
    try {
      const res = await fetch(url, { ...fetchOpts, body: attachmentFormData(type, file) });
      last = res;
      if (res.status !== 404) {
        return res;
      }
    } catch {
      continue;
    }
  }
  if (last) {
    return last;
  }
  return new Response(
    JSON.stringify({
      message: `Nao foi possivel contactar a API em ${API_URL} (rede/CORS). Confira VITE_API_URL no build, CORS_ORIGINS/FRONTEND_URL no .env da API, Nginx client_max_body_size e Cloudflare (nuvem cinza no subdominio da API para testar).`,
    }),
    { status: 502, headers: { "Content-Type": "application/json" } },
  );
}
