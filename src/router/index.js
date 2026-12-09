import { createRouter, createWebHistory } from "vue-router";
import { usePageLoaderStore } from "@/stores/usePageLoader";
import { useAuthStore } from "@/stores/useAuthStore";
import DashboardView from "@/views/DashboardView.vue";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/login",
      name: "login",
      component: () => import("@/views/LoginView.vue"),
      meta: {
        title: "Sign In · Kinesis",
        isOpen: true,
        hideHeader: true,
      },
    },
    {
      path: "/",
      name: "dashboard",
      component: DashboardView,
      meta: { title: "Overview · Kinesis" },
    },
    {
      path: "/sleep",
      name: "sleep",
      component: () => import("@/views/SleepView.vue"),
      meta: { title: "Sleep Archive · Kinesis" },
    },
    {
      path: "/coding",
      name: "coding",
      component: () => import("@/views/CodingView.vue"),
      meta: { title: "Coding Sessions · Kinesis" },
    },
    {
      path: "/ideas",
      name: "ideas",
      component: () => import("@/views/IdeasView.vue"),
      meta: { title: "Idea Vault · Kinesis" },
    },
    {
      path: "/movement",
      name: "movement",
      component: () => import("@/views/MovementView.vue"),
      meta: { title: "Movement Log · Kinesis" },
    },
    {
      path: "/mobile",
      component: () => import("@/components/layout/MobileShell.vue"),
      redirect: "/mobile/overview",
      meta: { requiresAuth: true, hideHeader: true, isMobile: true },
      children: [
        {
          path: "overview",
          name: "mobile-overview",
          component: () => import("@/views/mobile/MobileOverviewView.vue"),
        },
        {
          path: "sleep",
          name: "mobile-sleep",
          component: () => import("@/views/mobile/MobileSessionView.vue"),
          props: { domain: "sleep" },
        },
        {
          path: "coding",
          name: "mobile-coding",
          component: () => import("@/views/mobile/MobileSessionView.vue"),
          props: { domain: "coding" },
        },
        {
          path: "movement",
          name: "mobile-movement",
          component: () => import("@/views/mobile/MobileSessionView.vue"),
          props: { domain: "movement" },
        },
        {
          path: "ideas",
          name: "mobile-ideas",
          component: () => import("@/views/mobile/MobileIdeasView.vue"),
        },
      ],
    },
    // Catch-all redirects to Dashboard (which will guard to /login if unauthenticated)
    {
      path: "/:pathMatch(.*)*",
      redirect: "/",
    },
  ],
});

router.beforeEach(async (to, from) => {
  const loaderStore = usePageLoaderStore();
  const authStore = useAuthStore();

  if (to.path !== from.path) {
    loaderStore.startLoading();

    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });
  }

  // On cold boot, silently check if a valid 7-day refresh cookie exists
  if (!authStore.isInitialized) {
    await authStore.refreshSession();
  }

  const isPublicRoute = Boolean(to.meta.isOpen);

  // 1. Block unauthenticated access to all protected routes
  if (!isPublicRoute && !authStore.isAuthenticated) {
    return {
      name: "login",
      query: to.fullPath !== "/" ? { redirect: to.fullPath } : undefined,
    };
  }

  // 2. Prevent logged-in user from seeing the /login page
  if (to.name === "login" && authStore.isAuthenticated) {
    return { name: "dashboard" };
  }
});

router.afterEach((to) => {
  document.title = to.meta.title || "Kinesis";
});

export default router;
