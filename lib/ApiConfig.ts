import axios from "axios";
import { backendUrl } from "@/lib/backendUrl";
import { reportClientError } from "@/lib/errorReporting";

const clientConfig = {
  baseURL: backendUrl,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  timeout: 20000,
};

const Axios = axios.create(clientConfig);

const plain = axios.create(clientConfig);

// Ensure FormData requests automatically use multipart/form-data boundary instead of application/json
Axios.interceptors.request.use((config) => {
  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    if (config.headers) {
      delete config.headers["Content-Type"];
    }
  }
  return config;
});

const PUBLIC_AUTH_PATHS = [
  "auth/login",
  "auth/register",
  "auth/verify-otp",
  "auth/resend-otp",
  "auth/request-reset",
  "auth/validate-reset-token",
  "auth/reset-password",
  "auth/invite-info",
  "auth/accept-invite",
  "auth/logout",
];

const PUBLIC_PAGES = [
  "/login",
  "/register",
  "/register-partner",
  "/email-verification",
  "/forgot-password",
  "/reset-password",
];

const SESSION_CHECK_PATH = "auth/me";

const requestPath = (url = "") => url.replace(/^\/+/, "").split("?")[0];

const onPublicPage = () =>
  PUBLIC_PAGES.some((page) => window.location.pathname.startsWith(page));

function loginUrl() {
  const here = window.location.pathname + window.location.search;
  const params = new URLSearchParams({ sessionExpired: "1" });
  if (here && here !== "/" && !here.startsWith("/login")) {
    params.set("callbackUrl", here);
  }
  return `/login?${params.toString()}`;
}

let signingOut = false;

export async function forceSignOut() {
  if (typeof window === "undefined" || signingOut) return;
  signingOut = true;

  const target = loginUrl();

  try {
    await plain.post("auth/logout");
  } catch {
    // The middleware drops the cookie on the way in instead.
  }

  try {
    const { persistor } = await import("@/store/store");
    // Paused first: a thunk rejected by the same 401 would otherwise write
    // its error straight back over the cleared state.
    persistor.pause();
    await persistor.purge();
  } catch {
    // Nothing kept is worth failing the sign-out over.
  }

  window.location.replace(target);
}

let sessionCheck: Promise<boolean> | null = null;

function sessionIsGone() {
  if (!sessionCheck) {
    sessionCheck = plain
      .get(SESSION_CHECK_PATH)
      .then(() => false)
      .catch((error) => error?.response?.status === 401)
      .finally(() => {
        sessionCheck = null;
      });
  }
  return sessionCheck;
}

Axios.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const path = requestPath(error?.config?.url);

    // No answer at all: the API is down, unreachable or timed out. The backend
    // cannot record these itself, so the browser does (Admin -> Internal
    // Errors). Skipped when the user is simply offline or the call was
    // cancelled on purpose.
    if (
      !error?.response &&
      error?.code !== "ERR_CANCELED" &&
      typeof window !== "undefined" &&
      navigator.onLine !== false
    ) {
      const timedOut = error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT";
      reportClientError("NETWORK", error, {
        name: timedOut ? "Timeout" : "NetworkError",
        message: error?.message || (timedOut ? "Request timed out" : "Network Error"),
        stack: undefined,
        apiMethod: String(error?.config?.method || "GET").toUpperCase(),
        apiPath: `/${path}`,
        code: error?.code,
      });
    }

    if (
      status === 401 &&
      typeof window !== "undefined" &&
      !PUBLIC_AUTH_PATHS.includes(path) &&
      !onPublicPage()
    ) {
      const gone =
        path === SESSION_CHECK_PATH || (await sessionIsGone());

      if (gone) await forceSignOut();
    }

    return Promise.reject(error);
  },
);

export default Axios;
