<script setup>
import { ref, reactive, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import { Icon } from "@iconify/vue";
import { useAuthStore } from "@/stores/useAuthStore";
import { usePageLoaderStore } from "@/stores/usePageLoader";
import { useThemeStore } from "@/stores/useThemeStore";
import {
  IS_DEMO_MODE,
  DEMO_PASSKEY,
  DEMO_PERSONAS,
  getPersonaByUsername,
} from "@/demo/config";
import BaseInput from "@/components/ui/BaseInput.vue";
import BaseButton from "@/components/ui/BaseButton.vue";

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();
const loaderStore = usePageLoaderStore();
const themeStore = useThemeStore();

const form = reactive({
  username: "",
  password: "",
});

const fieldErrors = reactive({
  username: "",
  password: "",
});

// 'idle' | 'submitting' | 'error' | 'success'
const authState = ref("idle");
const statusMessage = ref("Enter your credentials to continue");
const activeDemoUsername = ref(null);
const copiedKey = ref(false);

onMounted(() => {
  loaderStore.finishLoading();
});

function clearErrors() {
  fieldErrors.username = "";
  fieldErrors.password = "";
  if (authState.value === "error") {
    authState.value = "idle";
    statusMessage.value = "Enter your credentials to continue";
  }
}

function validate() {
  let valid = true;
  if (!form.username.trim()) {
    fieldErrors.username = "Username is required";
    valid = false;
  }
  if (!form.password) {
    fieldErrors.password = "Passkey is required";
    valid = false;
  }
  return valid;
}

function mapErrorCodeToMessage(code) {
  switch (code) {
    case "InvalidCredentials":
      return "Invalid username or passkey rejected by vault";
    case "NoRefreshToken":
    case "TokenExpired":
    case "InvalidToken":
      return "Previous session expired · Please re-authenticate";
    default:
      return "Unable to reach authentication service";
  }
}

function fillDemoCredentials(persona) {
  if (authState.value === "submitting" || authState.value === "success") return;
  clearErrors();
  form.username = persona.username;
  form.password = persona.password;
  statusMessage.value = `Credentials loaded · ${persona.fullName}`;
}

async function quickSignInDemo(persona) {
  if (authState.value === "submitting" || authState.value === "success") return;
  activeDemoUsername.value = persona.username;
  fillDemoCredentials(persona);
  await handleSubmit();
}

async function copySharedPasskey() {
  try {
    await navigator.clipboard.writeText(DEMO_PASSKEY);
    copiedKey.value = true;
    setTimeout(() => {
      copiedKey.value = false;
    }, 1600);
  } catch {
    // Ignore clipboard permission errors
  }
}

async function handleSubmit() {
  clearErrors();
  if (!validate()) {
    authState.value = "error";
    statusMessage.value = "Validation failed · Complete required fields";
    return;
  }

  authState.value = "submitting";
  statusMessage.value = IS_DEMO_MODE
    ? "Verifying simulated operator signature..."
    : "Verifying cryptographic signature...";

  try {
    await authStore.login({
      username: form.username.trim(),
      password: form.password,
    });

    if (IS_DEMO_MODE) {
      const matched = getPersonaByUsername(form.username.trim());
      if (matched?.themeId) {
        themeStore.commitTheme(matched.themeId);
      }
    }

    authState.value = "success";
    statusMessage.value = "Session established · Mounting archive...";

    // Brief pause so user sees the crisp "Access Granted" confirmation
    setTimeout(() => {
      const redirectPath = route.query.redirect || "/";
      router.push(redirectPath);
    }, 350);
  } catch (err) {
    activeDemoUsername.value = null;
    authState.value = "error";
    statusMessage.value = mapErrorCodeToMessage(err.code);
  }
}
</script>

<template>
  <div
    class="min-h-screen w-full bg-background text-text-primary flex flex-col justify-between"
  >
    <!-- Top Warm Minimalist Header -->
    <header
      class="h-20 w-full border-b border-hairline/75 px-6 sm:px-10 lg:px-12 flex items-center justify-between"
    >
      <div class="flex items-center gap-3">
        <div
          class="w-8 h-8 rounded-full bg-text-secondary text-surface flex items-center justify-center shadow-(--shadow-studio-sm)"
        >
          <Icon icon="solar:music-library-2-linear" class="w-4 h-4" />
        </div>
        <span
          class="text-[15.5px] font-semibold tracking-[-0.025em] text-text-secondary"
        >
          Kinesis
        </span>
      </div>

      <div class="flex items-center gap-2.5">
        <span
          class="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface border border-hairline text-[12px] font-medium text-text-secondary shadow-(--shadow-studio-sm)"
        >
          <span
            v-if="IS_DEMO_MODE"
            class="w-2 h-2 rounded-full bg-accent-teal animate-pulse"
          />
          <span>{{
            IS_DEMO_MODE ? "Interactive sandbox" : "Personal workspace"
          }}</span>
        </span>

        <button
          type="button"
          @click="themeStore.toggleMode()"
          class="h-9 px-3.5 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) inline-flex items-center gap-1.5 text-[12.5px] font-medium text-text-secondary hover:bg-surface-muted/70 transition-all duration-150 focus:outline-none"
          :title="themeStore.isDark ? 'Switch to Light mode' : 'Switch to Dark mode'"
        >
          <Icon
            :icon="themeStore.isDark ? 'solar:moon-linear' : 'solar:sun-2-linear'"
            class="w-4 h-4 text-text-primary"
          />
          <span>{{ themeStore.isDark ? "Dark" : "Light" }}</span>
        </button>
      </div>
    </header>

    <!-- Center Login Console (+ Demo Operator Directory when IS_DEMO_MODE is active) -->
    <main class="flex-1 flex items-center justify-center p-6 sm:p-10">
      <div
        class="w-full"
        :class="
          IS_DEMO_MODE
            ? 'max-w-[1060px] grid grid-cols-1 lg:grid-cols-[410px_1fr] gap-7 items-stretch'
            : 'max-w-105'
        "
      >
        <!-- Left (or Centered): Sign In Card -->
        <div class="calm-modal p-8 sm:p-10 w-full flex flex-col justify-between">
          <div>
            <!-- Card Header -->
            <div
              class="pb-6 mb-6 border-b border-hairline/75 flex items-start justify-between gap-4"
            >
              <div>
                <h1
                  class="text-[24px] leading-8 font-semibold tracking-[-0.025em] text-text-secondary"
                >
                  Sign in
                </h1>
                <p class="text-[13px] leading-5 text-text-primary/80 mt-1">
                  {{
                    IS_DEMO_MODE
                      ? "Enter a demo profile or pick one from the list"
                      : "Enter your credentials to unlock your personal OS"
                  }}
                </p>
              </div>

              <div
                class="w-10 h-10 rounded-full bg-surface-muted flex items-center justify-center shrink-0"
              >
                <Icon
                  :icon="
                    authState === 'success'
                      ? 'solar:lock-unlocked-linear'
                      : 'solar:lock-keyhole-minimalistic-linear'
                  "
                  class="w-4 h-4 transition-colors duration-150"
                  :class="
                    authState === 'success'
                      ? 'text-accent-teal'
                      : 'text-text-secondary'
                  "
                />
              </div>
            </div>

            <!-- Login Form -->
            <form @submit.prevent="handleSubmit" novalidate class="space-y-2">
              <BaseInput
                id="kinesis-username"
                v-model="form.username"
                label="Username"
                placeholder="Enter username"
                icon="solar:user-id-linear"
                autocomplete="username"
                :disabled="
                  authState === 'submitting' || authState === 'success'
                "
                :error="fieldErrors.username"
                @update:model-value="clearErrors"
              />

              <BaseInput
                id="kinesis-password"
                v-model="form.password"
                type="password"
                label="Password"
                placeholder="••••••••••••"
                icon="solar:key-minimalistic-linear"
                autocomplete="current-password"
                :disabled="
                  authState === 'submitting' || authState === 'success'
                "
                :error="fieldErrors.password"
                @update:model-value="clearErrors"
              />

              <!-- Fixed-Height Status Bar (Zero Layout Shift!) -->
              <div class="pt-1 pb-3">
                <div
                  class="h-10 px-3.5 rounded-xl border flex items-center gap-2 text-[12px] font-medium transition-colors duration-150 ease-snappy"
                  :class="[
                    authState === 'error'
                      ? 'bg-primary/8 border-primary/35 text-primary'
                      : authState === 'success'
                        ? 'bg-accent-teal/10 border-accent-teal/35 text-accent-teal'
                        : 'bg-background/70 border-hairline text-text-primary/80',
                  ]"
                >
                  <Icon
                    :icon="
                      authState === 'error'
                        ? 'solar:shield-warning-linear'
                        : authState === 'success'
                          ? 'solar:shield-check-linear'
                          : 'solar:info-circle-linear'
                    "
                    class="w-4 h-4 shrink-0"
                  />
                  <span class="truncate">{{ statusMessage }}</span>
                </div>
              </div>

              <!-- Submit Action -->
              <BaseButton
                type="submit"
                variant="primary"
                full-width
                icon="solar:login-2-linear"
                :loading="authState === 'submitting'"
                :success="authState === 'success'"
              >
                Sign in
              </BaseButton>
            </form>
          </div>

          <!-- Subtle Sandbox Footnote inside Login Card (Demo Mode Only) -->
          <div
            v-if="IS_DEMO_MODE"
            class="mt-7 pt-5 border-t border-hairline/70 flex items-center justify-between text-[12px] text-text-primary/70"
          >
            <span>Local browser sandbox</span>
            <span class="font-medium text-accent-teal">Resets anytime</span>
          </div>
        </div>

        <!-- Right: Demo Profile Directory (Rendered ONLY when VITE_DEMO_MODE=true) -->
        <section
          v-if="IS_DEMO_MODE"
          class="calm-modal p-6 sm:p-8 flex flex-col justify-between select-none"
        >
          <div>
            <!-- Directory Header -->
            <div
              class="pb-5 mb-5 border-b border-hairline/75 flex flex-wrap items-start justify-between gap-3"
            >
              <div>
                <h2
                  class="text-[19px] leading-6 font-semibold tracking-[-0.02em] text-text-secondary"
                >
                  Demo profiles
                </h2>
                <p class="text-[13px] text-text-primary/75 mt-0.5">
                  5 ready-to-explore workspaces
                </p>
              </div>

              <button
                type="button"
                @click="copySharedPasskey"
                class="h-8 px-3 rounded-full bg-surface-muted/80 hover:bg-surface-muted inline-flex items-center gap-1.5 text-[12px] font-medium text-text-secondary transition-colors"
                title="Copy shared demo passkey"
              >
                <Icon
                  :icon="
                    copiedKey
                      ? 'solar:check-circle-linear'
                      : 'solar:copy-linear'
                  "
                  class="w-3.5 h-3.5"
                  :class="copiedKey ? 'text-accent-teal' : 'text-text-primary'"
                />
                <span class="font-mono text-[11.5px]">{{ DEMO_PASSKEY }}</span>
              </button>
            </div>

            <!-- Persona Cards List -->
            <div class="space-y-2.5">
              <div
                v-for="persona in DEMO_PERSONAS"
                :key="persona.username"
                class="group p-4 rounded-2xl border transition-all duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                :class="
                  activeDemoUsername === persona.username
                    ? 'bg-surface-muted/85 border-primary/40 shadow-(--shadow-studio-sm)'
                    : 'bg-background/60 border-hairline hover:bg-surface-muted/50'
                "
              >
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class="text-[14px] font-semibold text-text-secondary"
                    >
                      {{ persona.fullName }}
                    </span>
                    <span class="text-[12.5px] text-text-primary/75">
                      · {{ persona.role }}
                    </span>
                    <span
                      class="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary"
                    >
                      {{ persona.badge }}
                    </span>
                  </div>

                  <p class="text-[12.5px] text-text-primary/80 mt-1 leading-5">
                    {{ persona.accentHint }}
                  </p>

                  <div
                    class="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-text-primary/75"
                  >
                    <span
                      class="font-mono px-2 py-0.5 rounded-md bg-surface border border-hairline/80 text-text-secondary"
                    >
                      {{ persona.username }}
                    </span>
                    <span class="text-text-primary/40">·</span>
                    <span
                      class="font-mono px-2 py-0.5 rounded-md bg-surface border border-hairline/80 text-text-secondary"
                    >
                      {{ persona.password }}
                    </span>
                  </div>
                </div>

                <!-- Card Actions: Fill or 1-Click Sign In -->
                <div class="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    :disabled="
                      authState === 'submitting' || authState === 'success'
                    "
                    @click="fillDemoCredentials(persona)"
                    class="h-8 px-3 rounded-full bg-surface border border-hairline text-text-primary hover:text-text-secondary hover:bg-surface-muted/70 text-[12px] font-medium transition-colors disabled:opacity-50"
                    title="Auto-fill form credentials"
                  >
                    Fill
                  </button>

                  <button
                    type="button"
                    :disabled="
                      authState === 'submitting' || authState === 'success'
                    "
                    @click="quickSignInDemo(persona)"
                    class="h-8 px-3.5 rounded-full bg-text-secondary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-1.5 text-[12px] font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    <span>Enter</span>
                    <Icon icon="solar:arrow-right-linear" class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Directory Footer -->
          <div
            class="mt-5 pt-4 border-t border-hairline/70 flex flex-wrap items-center justify-between gap-2 text-[12px] text-text-primary/70"
          >
            <span>
              Changes stay in your browser · Reset anytime
            </span>
            <span>Press Ctrl+K inside</span>
          </div>
        </section>
      </div>
    </main>

    <!-- Subtle Bottom Spacer for Visual Balance -->
    <footer class="h-8 w-full" />
  </div>
</template>
