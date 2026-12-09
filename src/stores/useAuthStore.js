import { apiClient } from "@/api/client";
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { IS_DEMO_MODE, getPersonaByUsername } from "@/demo/config";
import {
  handleDemoAuthLogin,
  handleDemoAuthRefresh,
  handleDemoAuthLogout,
} from "@/demo/simulator";
import { resetAllDomainStores } from "@/demo/resetStores";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080/api";

export const useAuthStore = defineStore("auth", () => {
  const accessToken = ref(null);
  const user = ref(null);
  const isInitialized = ref(false);
  const sessionRevision = ref(0);

  const isAuthenticated = computed(() => Boolean(accessToken.value));
  const activeDemoPersona = computed(() =>
    IS_DEMO_MODE && user.value?.username
      ? getPersonaByUsername(user.value.username)
      : null,
  );

  function decodePayload(token) {
    try {
      const base64Url = token.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(decodeURIComponent(escape(window.atob(base64))));
    } catch {
      return null;
    }
  }

  function setAccess(token) {
    const prevUsername = user.value?.username;
    accessToken.value = token;
    user.value = token ? decodePayload(token) : null;
    if (prevUsername && user.value?.username && prevUsername !== user.value.username) {
      resetAllDomainStores();
      sessionRevision.value += 1;
    }
  }

  function clearSession() {
    accessToken.value = null;
    user.value = null;
    resetAllDomainStores();
  }

  function bumpSessionRevision() {
    resetAllDomainStores();
    sessionRevision.value += 1;
  }

  // POST /auth/login
  async function login({ username, password }) {
    const response = IS_DEMO_MODE
      ? await handleDemoAuthLogin({ username, password })
      : await fetch(`${API_BASE}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ username, password }),
        });

    const body = await response.json().catch(() => ({}));

    if (!response.ok || !body.success) {
      const errorCode = body?.error || "UnknownError";
      const err = new Error(errorCode);
      err.code = errorCode;
      err.status = response.status;
      throw err;
    }

    resetAllDomainStores();
    setAccess(body.data.access);
    sessionRevision.value += 1;
    isInitialized.value = true;
    return body.data;
  }

  // POST /auth/refresh
  let refreshPromise = null;
  async function refreshSession() {
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async () => {
      try {
        const response = IS_DEMO_MODE
          ? await handleDemoAuthRefresh()
          : await fetch(`${API_BASE}/auth/refresh`, {
              method: "POST",
              credentials: "include",
            });

        const body = await response.json().catch(() => ({}));

        if (!response.ok || !body.success || !body.data?.access) {
          clearSession();
          return false;
        }

        setAccess(body.data.access);
        return true;
      } catch {
        clearSession();
        return false;
      } finally {
        isInitialized.value = true;
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  }

  async function logout() {
    try {
      if (IS_DEMO_MODE) {
        await handleDemoAuthLogout();
      } else if (accessToken.value) {
        await apiClient("/auth/logout", { method: "POST" });
      }
    } catch (err) {
      console.warn(
        "Logout request encountered an issue, clearing local session:",
        err,
      );
    } finally {
      clearSession();
    }
  }

  return {
    accessToken,
    user,
    isInitialized,
    isAuthenticated,
    sessionRevision,
    activeDemoPersona,
    setAccess,
    clearSession,
    bumpSessionRevision,
    login,
    refreshSession,
    logout,
  };
});
