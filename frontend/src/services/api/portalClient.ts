import axios, {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

// Client do PORTAL DO SOLICITANTE (servidor). Realm isolado do app da equipe:
// token próprio (chave distinta), instância axios própria. Assim um servidor e
// um técnico podem até conviver no mesmo navegador sem um derrubar o outro.
const PORTAL_TOKEN_KEY = "sige-ti.portal-token";

export function getPortalToken(): string | null {
  return localStorage.getItem(PORTAL_TOKEN_KEY);
}

export function setPortalToken(token: string) {
  localStorage.setItem(PORTAL_TOKEN_KEY, token);
}

export function clearPortalToken() {
  localStorage.removeItem(PORTAL_TOKEN_KEY);
}

const baseURL = `${import.meta.env.VITE_API_BASE_URL ?? ""}/api/v1`;

export const apiPortal: AxiosInstance = axios.create({
  baseURL,
  headers: { "Content-Type": "application/json" },
});

apiPortal.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getPortalToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let onUnauthorized: (() => void) | null = null;
export function setPortalOnUnauthorized(cb: () => void) {
  onUnauthorized = cb;
}

apiPortal.interceptors.response.use(
  (res) => res,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      clearPortalToken();
      if (onUnauthorized) onUnauthorized();
    }
    return Promise.reject(error);
  }
);
