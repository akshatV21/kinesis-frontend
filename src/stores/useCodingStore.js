import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { apiClient } from "@/api/client";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useToastStore } from "@/stores/useToastStore";
import {
  getNowIST,
  toISODateOnly,
  toInputDateStr,
  calculateSessionDuration,
  formatDuration,
  minutesToTimeStr,
  getDayOfYearIndex,
  isLeapYear,
} from "@/utils/datetime";

export const CODING_TYPES = ["work", "personal"];
const MIN_LIST_LOAD_MS = 250;

export const useCodingStore = defineStore("coding", () => {
  const activeSessionStore = useActiveSessionStore();
  const toastStore = useToastStore();

  const sessions = ref([]);
  const nextCursor = ref(null);
  const isFetchingList = ref(false);
  const tablesByYear = ref({});
  const lastError = ref(null);

  const currentCoding = computed(() =>
    activeSessionStore.activeType === "coding"
      ? activeSessionStore.activeSession
      : null,
  );

  function formatErrorMessage(code) {
    switch (code) {
      case "CodingSessionAlreadyActive":
      case "SessionAlreadyActive":
        return "Another session is currently active";
      case "CodingSessionNotFound":
        return "Target coding session was not found";
      case "InvalidSessionTime":
        return "Invalid time range (minimum 20m required)";
      default:
        return "Server rejected telemetry sync · Changes reverted";
    }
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

  function adjustLocalTableStats(toDate, deltaMinutes) {
    if (!toDate || !deltaMinutes) return;
    const pureDate = toInputDateStr(toDate);
    const year = parseInt(pureDate.slice(0, 4), 10);
    const dayIndex = getDayOfYearIndex(pureDate);

    if (!tablesByYear.value[year]) {
      const days = isLeapYear(year) ? 366 : 365;
      tablesByYear.value[year] = new Array(days).fill(0);
    }

    const currentVal = tablesByYear.value[year][dayIndex] || 0;
    tablesByYear.value[year][dayIndex] = Math.max(0, currentVal + deltaMinutes);
  }

  /**
   * GET /coding/current
   */
  async function fetchCurrent() {
    try {
      const response = await apiClient("/coding/current");
      const body = await response.json().catch(() => ({}));

      if (response.ok && body.success && body.data?.session) {
        const normalized = {
          ...body.data.session,
          fromDate: toISODateOnly(body.data.session.fromDate),
        };
        activeSessionStore.setActive("coding", normalized);
        return normalized;
      } else {
        activeSessionStore.clearActive("coding");
        return null;
      }
    } catch {
      activeSessionStore.clearActive("coding");
      return null;
    }
  }

  /**
   * GET /coding/list
   */
  async function fetchList(params = {}, append = false) {
    const startedAt = performance.now();
    isFetchingList.value = true;
    lastError.value = null;

    try {
      const query = new URLSearchParams();
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== "") {
          query.set(key, String(val));
        }
      });

      const qs = query.toString();
      const response = await apiClient(`/coding/list${qs ? `?${qs}` : ""}`);
      const data = await parseResponse(response);

      // Handle both { data: { sessions: { sessions, cursor } } } and { data: { sessions, cursor } }
      const rawList = Array.isArray(data?.sessions)
        ? data.sessions
        : data?.sessions?.sessions || [];
      const rawCursor = Array.isArray(data?.sessions)
        ? data.cursor
        : data?.sessions?.cursor || null;

      const normalized = rawList.map((s) => ({
        ...s,
        fromDate: toISODateOnly(s.fromDate),
        toDate: s.toDate ? toISODateOnly(s.toDate) : null,
      }));

      const elapsed = performance.now() - startedAt;
      const remaining = Math.max(0, MIN_LIST_LOAD_MS - elapsed);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }

      sessions.value = append ? [...sessions.value, ...normalized] : normalized;
      nextCursor.value = rawCursor;
      return { sessions: sessions.value, cursor: nextCursor.value };
    } catch (err) {
      lastError.value = err.code || "FailedToFetchSessions";
      throw err;
    } finally {
      isFetchingList.value = false;
    }
  }

  /**
   * GET /coding/table?year=YYYY
   */
  async function fetchTable(year = getNowIST().year) {
    try {
      const response = await apiClient(`/coding/table?year=${year}`);
      const body = await response.json().catch(() => ({}));

      if (response.ok && body.success && body.data?.table) {
        tablesByYear.value[year] = body.data.table.stats;
        return body.data.table.stats;
      }

      const days = isLeapYear(year) ? 366 : 365;
      tablesByYear.value[year] = new Array(days).fill(0);
      return tablesByYear.value[year];
    } catch {
      const days = isLeapYear(year) ? 366 : 365;
      tablesByYear.value[year] = new Array(days).fill(0);
      return tablesByYear.value[year];
    }
  }

  /**
   * POST /coding/start
   * Requires: { fromDate, fromMinutes, type: 'work' | 'personal' }
   */
  async function startSession(customPayload = null) {
    try {
      activeSessionStore.assertCanStart();
    } catch (err) {
      toastStore.error(
        "Cannot Start Session",
        formatErrorMessage(err.code),
        "LOCKED",
      );
      throw err;
    }

    lastError.value = null;
    const now = getNowIST();
    const payload = {
      fromDate: toISODateOnly(customPayload?.fromDate || now.isoDate),
      fromMinutes: customPayload?.fromMinutes ?? now.minutes,
      type: customPayload?.type || "work",
    };

    const optimisticActive = {
      id: `temp-coding-${Date.now()}`,
      fromDate: payload.fromDate,
      fromMinutes: payload.fromMinutes,
      toDate: null,
      toMinutes: null,
      type: payload.type,
      notes: "",
      status: "active",
      _syncing: true,
    };
    activeSessionStore.setActive("coding", optimisticActive);

    try {
      const response = await apiClient("/coding/start", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);
      const confirmed = await fetchCurrent();

      toastStore.success(
        "Coding Session Initialized",
        `${payload.type.toUpperCase()} · Recording from ${minutesToTimeStr(payload.fromMinutes)} IST`,
        "LIVE",
      );
      return confirmed;
    } catch (err) {
      activeSessionStore.clearActive("coding");
      lastError.value = err.code;
      toastStore.error(
        "Failed to Start Coding",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  /**
   * POST /coding/save
   * Saves live scratchpad notes for the currently active coding session.
   */
  async function saveNotes({ codingId, notes }) {
    const active = currentCoding.value;
    const targetId = codingId || active?.id;
    if (!targetId) return;

    const previousNotes = active?.notes ?? "";

    // Optimistically update active session notes in memory
    if (active && active.id === targetId) {
      activeSessionStore.setActive("coding", { ...active, notes });
    }

    try {
      const response = await apiClient("/coding/save", {
        method: "POST",
        body: JSON.stringify({ codingId: targetId, notes }),
      });
      await parseResponse(response);
      toastStore.success(
        "Session Notes Saved",
        "Scratchpad synced to active session",
        "SAVE",
      );
    } catch (err) {
      if (active && active.id === targetId) {
        activeSessionStore.setActive("coding", {
          ...active,
          notes: previousNotes,
        });
      }
      lastError.value = err.code;
      toastStore.error(
        "Failed to Save Notes",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  /**
   * POST /coding/complete
   */
  async function completeSession({ toDate, toMinutes, notes, type }) {
    const active = currentCoding.value;
    if (!active) {
      toastStore.error(
        "No Active Session",
        "No running coding session found",
        "ERR",
      );
      const err = new Error("CodingSessionNotFound");
      err.code = "CodingSessionNotFound";
      throw err;
    }

    const now = getNowIST();
    const payload = {
      sessionId: active.id,
      toDate: toISODateOnly(toDate || now.isoDate),
      toMinutes: toMinutes ?? now.minutes,
      notes: notes ?? active.notes ?? "",
      type: type || active.type || "work",
    };

    const duration = calculateSessionDuration(
      active.fromDate,
      active.fromMinutes,
      payload.toDate,
      payload.toMinutes,
    );

    const completedOptimistic = {
      ...active,
      toDate: payload.toDate,
      toMinutes: payload.toMinutes,
      notes: payload.notes,
      type: payload.type,
      status: "completed",
      _syncing: true,
    };

    activeSessionStore.clearActive("coding");
    sessions.value.unshift(completedOptimistic);
    adjustLocalTableStats(payload.toDate, duration);

    try {
      const response = await apiClient("/coding/complete", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);
      toastStore.success(
        "Coding Session Logged",
        `${formatDuration(duration, "compact")} archived · ${payload.type.toUpperCase()}`,
        "SAVED",
      );
      await fetchList();
    } catch (err) {
      sessions.value = sessions.value.filter((s) => s.id !== active.id);
      activeSessionStore.setActive("coding", active);
      adjustLocalTableStats(payload.toDate, -duration);
      lastError.value = err.code;
      toastStore.error(
        "Failed to Complete Session",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  /**
   * POST /coding/create
   */
  async function createSession({
    fromDate,
    toDate,
    fromMinutes,
    toMinutes,
    type,
    notes,
  }) {
    try {
      activeSessionStore.assertCanStart();
    } catch (err) {
      toastStore.error(
        "Session Currently Active",
        formatErrorMessage(err.code),
        "LOCKED",
      );
      throw err;
    }

    lastError.value = null;
    const payload = {
      fromDate: toISODateOnly(fromDate),
      toDate: toISODateOnly(toDate),
      fromMinutes: Number(fromMinutes),
      toMinutes: Number(toMinutes),
      type: type || "work",
      notes: notes || "",
    };

    const duration = calculateSessionDuration(
      payload.fromDate,
      payload.fromMinutes,
      payload.toDate,
      payload.toMinutes,
    );

    const tempId = `temp-create-coding-${Date.now()}`;
    const optimisticEntry = {
      id: tempId,
      ...payload,
      status: "completed",
      _syncing: true,
    };

    sessions.value.unshift(optimisticEntry);
    adjustLocalTableStats(payload.toDate, duration);

    try {
      const response = await apiClient("/coding/create", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);
      toastStore.success(
        "Coding Entry Created",
        `${formatDuration(duration, "compact")} added · ${payload.type.toUpperCase()}`,
        "CREATE",
      );
      await fetchList();
    } catch (err) {
      sessions.value = sessions.value.filter((s) => s.id !== tempId);
      adjustLocalTableStats(payload.toDate, -duration);
      lastError.value = err.code;
      toastStore.error(
        "Failed to Create Entry",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  /**
   * PATCH /coding/update
   */
  async function updateSession({ sessionId, notes, type }) {
    const idx = sessions.value.findIndex((s) => s.id === sessionId);
    const backup = idx !== -1 ? { ...sessions.value[idx] } : null;

    if (idx !== -1) {
      sessions.value[idx] = {
        ...sessions.value[idx],
        notes: notes !== undefined ? notes : sessions.value[idx].notes,
        type: type ?? sessions.value[idx].type,
        _syncing: true,
      };
    }

    try {
      const response = await apiClient("/coding/update", {
        method: "PATCH",
        body: JSON.stringify({ sessionId, notes, type }),
      });
      await parseResponse(response);
      if (idx !== -1) sessions.value[idx]._syncing = false;

      toastStore.success(
        "Coding Record Updated",
        `Track: ${(type || "").toUpperCase()} · Notes synced`,
        "PATCH",
      );
    } catch (err) {
      if (idx !== -1 && backup) sessions.value[idx] = backup;
      lastError.value = err.code;
      toastStore.error(
        "Failed to Update Record",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  /**
   * DELETE /coding/:codingId
   */
  async function deleteSession(codingId) {
    const isDeletingActive = currentCoding.value?.id === codingId;
    const activeBackup = isDeletingActive ? { ...currentCoding.value } : null;

    const idx = sessions.value.findIndex((s) => s.id === codingId);
    const listBackup = idx !== -1 ? { ...sessions.value[idx] } : null;

    let durationToSubtract = 0;
    if (listBackup && listBackup.status === "completed" && listBackup.toDate) {
      durationToSubtract = calculateSessionDuration(
        listBackup.fromDate,
        listBackup.fromMinutes,
        listBackup.toDate,
        listBackup.toMinutes,
      );
    }

    if (isDeletingActive) activeSessionStore.clearActive("coding");
    if (idx !== -1) sessions.value.splice(idx, 1);
    if (durationToSubtract > 0 && listBackup?.toDate) {
      adjustLocalTableStats(listBackup.toDate, -durationToSubtract);
    }

    try {
      const response = await apiClient(`/coding/${codingId}`, {
        method: "DELETE",
      });
      await parseResponse(response);

      toastStore.success(
        isDeletingActive ? "Active Coding Aborted" : "Coding Record Deleted",
        isDeletingActive
          ? "Live timer discarded without logging"
          : "Entry permanently removed from archive",
        "DEL",
      );
    } catch (err) {
      if (isDeletingActive && activeBackup)
        activeSessionStore.setActive("coding", activeBackup);
      if (idx !== -1 && listBackup) sessions.value.splice(idx, 0, listBackup);
      if (durationToSubtract > 0 && listBackup?.toDate) {
        adjustLocalTableStats(listBackup.toDate, durationToSubtract);
      }
      lastError.value = err.code;
      toastStore.error(
        "Failed to Delete Record",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  return {
    sessions,
    nextCursor,
    isFetchingList,
    tablesByYear,
    lastError,
    currentCoding,
    fetchCurrent,
    fetchList,
    fetchTable,
    startSession,
    saveNotes,
    completeSession,
    createSession,
    updateSession,
    deleteSession,
  };
});
