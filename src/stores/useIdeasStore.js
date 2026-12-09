import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { apiClient } from "@/api/client";
import { useToastStore } from "@/stores/useToastStore";

const MIN_LIST_LOAD_MS = 250;

export const useIdeasStore = defineStore("ideas", () => {
  const toastStore = useToastStore();

  const ideas = ref([]);
  const activeIdeaId = ref(null);
  const nextCursor = ref(null);
  const isFetchingList = ref(false);
  const isCreating = ref(false);
  const lastError = ref(null);

  const activeIdea = computed(
    () => ideas.value.find((item) => item.id === activeIdeaId.value) || null,
  );

  function formatErrorMessage(code) {
    if (code === "ideaNotFound") return "Target idea was not found in vault";
    return "Server rejected sync · Changes reverted";
  }

  async function parseResponse(response) {
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.success === false) {
      const code = body?.error || "InternalServerError";
      const err = new Error(code);
      err.code = code;
      throw err;
    }
    return body.data;
  }

  function selectIdea(id) {
    activeIdeaId.value = id;
  }

  /**
   * GET /ideas/list?limit=10&cursor=...
   */
  async function fetchList(params = {}, append = false) {
    const startedAt = performance.now();
    isFetchingList.value = true;
    lastError.value = null;

    try {
      const query = new URLSearchParams();
      if (params.limit) query.set("limit", String(params.limit));
      if (params.cursor) query.set("cursor", String(params.cursor));

      const qs = query.toString();
      const response = await apiClient(`/ideas/list${qs ? `?${qs}` : ""}`);
      const data = await parseResponse(response);

      const fetched = data?.ideas || [];

      const elapsed = performance.now() - startedAt;
      const remaining = Math.max(0, MIN_LIST_LOAD_MS - elapsed);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }

      ideas.value = append ? [...ideas.value, ...fetched] : fetched;
      nextCursor.value = data?.cursor || null;

      // Auto-select the newest idea if nothing is currently selected
      if (!activeIdeaId.value && ideas.value.length > 0) {
        activeIdeaId.value = ideas.value[0].id;
      }

      return { ideas: ideas.value, cursor: nextCursor.value };
    } catch (err) {
      lastError.value = err.code || "FailedToFetchIdeas";
      throw err;
    } finally {
      isFetchingList.value = false;
    }
  }

  /**
   * POST /ideas/create
   * Creates a blank idea on the backend and selects it immediately.
   */
  async function createIdea() {
    if (isCreating.value) return null;
    isCreating.value = true;
    lastError.value = null;

    try {
      const response = await apiClient("/ideas/create", {
        method: "POST",
      });
      const data = await parseResponse(response);
      const created = data?.idea;

      if (created) {
        ideas.value.unshift(created);
        activeIdeaId.value = created.id;
        toastStore.success(
          "New Idea Initialized",
          "Ready for capture in vault",
          "CREATE",
        );
      }

      return created;
    } catch (err) {
      lastError.value = err.code;
      toastStore.error(
        "Failed to Create Idea",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    } finally {
      isCreating.value = false;
    }
  }

  /**
   * PATCH /ideas/update
   * Body: { ideaId, title, idea }
   */
  async function updateIdea({ ideaId, title, idea }, { silent = false } = {}) {
    const idx = ideas.value.findIndex((item) => item.id === ideaId);
    const backup = idx !== -1 ? { ...ideas.value[idx] } : null;

    const cleanTitle = (title ?? "").trim() || "No Title Added";
    const cleanContent = idea ?? "";

    // Optimistic update
    if (idx !== -1) {
      ideas.value[idx] = {
        ...ideas.value[idx],
        title: cleanTitle,
        idea: cleanContent,
        _syncing: true,
      };
    }

    try {
      const response = await apiClient("/ideas/update", {
        method: "PATCH",
        body: JSON.stringify({
          ideaId,
          title: cleanTitle,
          idea: cleanContent,
        }),
      });
      await parseResponse(response);

      if (idx !== -1) {
        ideas.value[idx]._syncing = false;
      }

      if (!silent) {
        toastStore.success(
          "Idea Saved",
          `"${cleanTitle}" synced to vault`,
          "SAVE",
        );
      }
    } catch (err) {
      if (idx !== -1 && backup) {
        ideas.value[idx] = backup;
      }
      lastError.value = err.code;
      toastStore.error(
        "Failed to Save Idea",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  /**
   * DELETE /ideas/delete?ideaId=<id>
   */
  async function deleteIdea(ideaId) {
    const idx = ideas.value.findIndex((item) => item.id === ideaId);
    if (idx === -1) return;

    const backup = { ...ideas.value[idx] };
    const wasActive = activeIdeaId.value === ideaId;

    // Optimistic removal
    ideas.value.splice(idx, 1);

    if (wasActive) {
      const nextSelection = ideas.value[idx] || ideas.value[idx - 1] || null;
      activeIdeaId.value = nextSelection ? nextSelection.id : null;
    }

    try {
      const response = await apiClient(
        `/ideas/delete?ideaId=${encodeURIComponent(ideaId)}`,
        {
          method: "DELETE",
        },
      );
      await parseResponse(response);

      toastStore.success(
        "Idea Deleted",
        `"${backup.title}" removed from vault`,
        "DEL",
      );
    } catch (err) {
      // Rollback
      ideas.value.splice(idx, 0, backup);
      if (wasActive) activeIdeaId.value = backup.id;
      lastError.value = err.code;
      toastStore.error(
        "Failed to Delete Idea",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  return {
    ideas,
    activeIdeaId,
    activeIdea,
    nextCursor,
    isFetchingList,
    isCreating,
    lastError,
    selectIdea,
    fetchList,
    createIdea,
    updateIdea,
    deleteIdea,
  };
});
