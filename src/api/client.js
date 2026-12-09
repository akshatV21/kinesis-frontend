import { useAuthStore } from "@/stores/useAuthStore";
import router from "@/router";
import { IS_DEMO_MODE } from "@/demo/config";
import { handleDemoRequest } from "@/demo/simulator";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080/api";

export async function apiClient(endpoint, options = {}) {
  const authStore = useAuthStore();

  const doRequest = async (token) => {
    if (IS_DEMO_MODE) {
      return handleDemoRequest(endpoint, options, token);
    }

    const headers = new Headers(options.headers || {});
    if (!headers.has("Content-Type") && options.body) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    return fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
      credentials: "include",
    });
  };

  let response = await doRequest(authStore.accessToken);

  if (response.status === 401 && endpoint !== "/auth/logout") {
    const refreshed = await authStore.refreshSession();
    // ...
    if (refreshed) {
      response = await doRequest(authStore.accessToken);
    } else {
      authStore.clearSession();
      if (router.currentRoute.value.name !== "login") {
        router.push({ name: "login" });
      }
    }
  }

  return response;
}
