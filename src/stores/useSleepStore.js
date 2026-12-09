import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { apiClient } from "@/api/client";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import {
  getNowIST,
  toISODateOnly,
  toInputDateStr,
  calculateSessionDuration,
  getDayOfYearIndex,
  isLeapYear,
  minutesToTimeStr,
  formatDuration,
} from "@/utils/datetime";
import { useToastStore } from "@/stores/useToastStore";

export const SLEEP_QUALITIES = ["horrible", "bad", "fine", "good", "great"];
export const SLEEP_SCHEDULES = ["night", "day"];

export const useSleepStore = defineStore("sleep", () => {
  const activeSessionStore = useActiveSessionStore();
  const toastStore = useToastStore();

  const MIN_LIST_LOAD_MS = 500;

  const sessions = ref([]);
  const nextCursor = ref(null);
  const isFetchingList = ref(false);
  const tablesByYear = ref({});
  const lastError = ref(null);

  const currentSleep = computed(() =>
    activeSessionStore.activeType === "sleep"
      ? activeSessionStore.activeSession
      : null,
  );

  async function parseResponse(response) {
    const body = await response.json().catch(() => ({}));
    console.log("API Response:", response.status, body);
    if (!response.ok || body.success === false) {
      const code = body?.error || "InternalServerError";
      const err = new Error(code);
      err.code = code;
      throw err;
    }
    return body.data;
  }

  function formatErrorMessage(code) {
    switch (code) {
      case "SessionAlreadyActive":
        return "Another session is currently active";
      case "SleepSessionNotFound":
        return "Target sleep record was not found";
      case "InvalidSessionTime":
        return "Invalid time range (minimum 15m required)";
      default:
        return "Server rejected telemetry sync · Changes reverted";
    }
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

  async function fetchCurrent() {
    try {
      const response = await apiClient("/sleep/current");
      const body = await response.json().catch(() => ({}));

      if (response.ok && body.success && body.data?.sleep) {
        const normalized = {
          ...body.data.sleep,
          fromDate: toISODateOnly(body.data.sleep.fromDate),
        };
        activeSessionStore.setActive("sleep", normalized);
        return normalized;
      } else {
        activeSessionStore.clearActive("sleep");
        return null;
      }
    } catch {
      activeSessionStore.clearActive("sleep");
      return null;
    }
  }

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
      const response = await apiClient(`/sleep/list${qs ? `?${qs}` : ""}`);
      const data = await parseResponse(response);

      const normalized = (data.sessions || []).map((s) => ({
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
      nextCursor.value = data.cursor || null;
      return { sessions: sessions.value, cursor: nextCursor.value };
    } catch (err) {
      lastError.value = err.code || "FailedToFetchSessions";
      throw err;
    } finally {
      isFetchingList.value = false;
    }
  }

  async function fetchTable(year = getNowIST().year) {
    try {
      const response = await apiClient(`/sleep/table?year=${year}`);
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

  // POST /sleep/start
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
    };

    const optimisticActive = {
      id: `temp-active-${Date.now()}`,
      fromDate: payload.fromDate,
      fromMinutes: payload.fromMinutes,
      toDate: null,
      toMinutes: null,
      quality: null,
      schedule: null,
      status: "active",
      _syncing: true,
    };
    activeSessionStore.setActive("sleep", optimisticActive);

    try {
      const response = await apiClient("/sleep/start", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);
      const confirmed = await fetchCurrent();

      toastStore.success(
        "Sleep Session Initialized",
        `Recording from ${minutesToTimeStr(payload.fromMinutes)} IST`,
        "LIVE",
      );
      return confirmed;
    } catch (err) {
      activeSessionStore.clearActive("sleep");
      lastError.value = err.code;
      toastStore.error(
        "Failed to Start Session",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  // POST /sleep/complete
  async function completeSession({ toDate, toMinutes, quality, schedule }) {
    const active = currentSleep.value;
    if (!active) {
      toastStore.error(
        "No Active Session",
        "No running sleep session found to complete",
        "ERR",
      );
      const err = new Error("SleepSessionNotFound");
      err.code = "SleepSessionNotFound";
      throw err;
    }

    const now = getNowIST();
    const payload = {
      sleepId: active.id,
      toDate: toISODateOnly(toDate || now.isoDate),
      toMinutes: toMinutes ?? now.minutes,
      quality,
      schedule,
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
      quality: payload.quality,
      schedule: payload.schedule,
      status: "completed",
      _syncing: true,
    };

    activeSessionStore.clearActive("sleep");
    sessions.value.unshift(completedOptimistic);
    adjustLocalTableStats(payload.toDate, duration);

    try {
      const response = await apiClient("/sleep/complete", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);
      toastStore.success(
        "Sleep Session Logged",
        `${formatDuration(duration, "compact")} archived · Quality: ${quality.toUpperCase()}`,
        "SAVED",
      );
      await fetchList();
    } catch (err) {
      sessions.value = sessions.value.filter((s) => s.id !== active.id);
      activeSessionStore.setActive("sleep", active);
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

  // POST /sleep/create
  async function createSession({
    fromDate,
    toDate,
    fromMinutes,
    toMinutes,
    quality,
    schedule,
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
      quality,
      schedule,
    };

    const duration = calculateSessionDuration(
      payload.fromDate,
      payload.fromMinutes,
      payload.toDate,
      payload.toMinutes,
    );

    const tempId = `temp-create-${Date.now()}`;
    const optimisticEntry = {
      id: tempId,
      ...payload,
      status: "completed",
      _syncing: true,
    };

    sessions.value.unshift(optimisticEntry);
    adjustLocalTableStats(payload.toDate, duration);

    try {
      const response = await apiClient("/sleep/create", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);
      toastStore.success(
        "Manual Sleep Entry Created",
        `${formatDuration(duration, "compact")} added to archive`,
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

  // PATCH /sleep/update
  async function updateSession({ sleepId, quality, schedule }) {
    const idx = sessions.value.findIndex((s) => s.id === sleepId);
    const backup = idx !== -1 ? { ...sessions.value[idx] } : null;

    if (idx !== -1) {
      sessions.value[idx] = {
        ...sessions.value[idx],
        quality: quality ?? sessions.value[idx].quality,
        schedule: schedule ?? sessions.value[idx].schedule,
        _syncing: true,
      };
    }

    try {
      const response = await apiClient("/sleep/update", {
        method: "PATCH",
        body: JSON.stringify({ sleepId, quality, schedule }),
      });
      await parseResponse(response);
      if (idx !== -1) sessions.value[idx]._syncing = false;

      toastStore.success(
        "Sleep Telemetry Updated",
        `Quality: ${(quality || "").toUpperCase()} · Cycle: ${(schedule || "").toUpperCase()}`,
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

  // DELETE /sleep/:sleepId
  async function deleteSession(sleepId) {
    const isDeletingActive = currentSleep.value?.id === sleepId;
    const activeBackup = isDeletingActive ? { ...currentSleep.value } : null;

    const idx = sessions.value.findIndex((s) => s.id === sleepId);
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

    if (isDeletingActive) activeSessionStore.clearActive("sleep");
    if (idx !== -1) sessions.value.splice(idx, 1);
    if (durationToSubtract > 0 && listBackup?.toDate) {
      adjustLocalTableStats(listBackup.toDate, -durationToSubtract);
    }

    try {
      const response = await apiClient(`/sleep/${sleepId}`, {
        method: "DELETE",
      });
      await parseResponse(response);

      toastStore.success(
        isDeletingActive ? "Active Session Aborted" : "Sleep Record Deleted",
        isDeletingActive
          ? "Live timer discarded without logging"
          : "Entry permanently removed from archive",
        "DEL",
      );
    } catch (err) {
      if (isDeletingActive && activeBackup)
        activeSessionStore.setActive("sleep", activeBackup);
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
    currentSleep,
    fetchCurrent,
    fetchList,
    fetchTable,
    startSession,
    completeSession,
    createSession,
    updateSession,
    deleteSession,
  };
});
