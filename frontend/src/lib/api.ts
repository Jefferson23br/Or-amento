export const API_URL = import.meta.env.VITE_API_URL ?? "https://api.example.com";
export const TOKEN_KEY = "orcamento_token";

export function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}
