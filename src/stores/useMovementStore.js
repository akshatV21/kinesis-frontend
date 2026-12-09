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
  formatDistance,
  minutesToTimeStr,
  getDayOfYearIndex,
  isLeapYear,
} from "@/utils/datetime";

export const GO_MODES = ["walk", "run", "mixed"];
const MIN_LIST_LOAD_MS = 250;

export const useMovementStore = defineStore("movement", () => {
  const activeSessionStore = useActiveSessionStore();
  const toastStore = useToastStore();

  const sessions = ref([]);
  const nextCursor = ref(null);
  const isFetchingList = ref(false);

  // Map of year -> { minutes: Int[], steps: Int[], distance: Float[] }
  const fullTablesByYear = ref({});
  const lastError = ref(null);

  const currentMovement = computed(() =>
    activeSessionStore.activeType === "movement"
      ? activeSessionStore.activeSession
      : null,
  );

  // Compatibility map (year -> minutes[]) for DomainMonthMatrix & DomainYearHeatmapModal
  const minutesTablesByYear = computed(() => {
    const map = {};
    Object.entries(fullTablesByYear.value).forEach(([yr, table]) => {
      map[yr] = table?.minutes || [];
    });
    return map;
  });

  function createEmptyYearTable(year) {
    const days = isLeapYear(year) ? 366 : 365;
    return {
      minutes: new Array(days).fill(0),
      steps: new Array(days).fill(0),
      distance: new Array(days).fill(0),
    };
  }

  function formatErrorMessage(code) {
    switch (code) {
      case "GoSessionAlreadyActive":
      case "SessionAlreadyActive":
        return "Another session is currently active";
      case "GoSessionNotFound":
        return "Target movement session was not found";
      case "InvalidSessionTime":
        return "Invalid time range (minimum 15m required)";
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

  function adjustLocalTableStats(
    toDate,
    deltaMinutes = 0,
    deltaSteps = 0,
    deltaDistance = 0,
  ) {
    if (!toDate) return;
    const pureDate = toInputDateStr(toDate);
    const year = parseInt(pureDate.slice(0, 4), 10);
    const dayIndex = getDayOfYearIndex(pureDate);

    if (!fullTablesByYear.value[year]) {
      fullTablesByYear.value[year] = createEmptyYearTable(year);
    }

    const t = fullTablesByYear.value[year];
    if (deltaMinutes)
      t.minutes[dayIndex] = Math.max(
        0,
        (t.minutes[dayIndex] || 0) + deltaMinutes,
      );
    if (deltaSteps)
      t.steps[dayIndex] = Math.max(0, (t.steps[dayIndex] || 0) + deltaSteps);
    if (deltaDistance)
      t.distance[dayIndex] = Math.max(
        0,
        (t.distance[dayIndex] || 0) + deltaDistance,
      );
  }

  /**
   * GET /go/current
   */
  async function fetchCurrent() {
    try {
      const response = await apiClient("/go/current");
      const body = await response.json().catch(() => ({}));

      if (response.ok && body.success && body.data?.session) {
        const normalized = {
          ...body.data.session,
          fromDate: toISODateOnly(body.data.session.fromDate),
        };
        activeSessionStore.setActive("movement", normalized);
        return normalized;
      } else {
        activeSessionStore.clearActive("movement");
        return null;
      }
    } catch {
      activeSessionStore.clearActive("movement");
      return null;
    }
  }

  /**
   * GET /go/list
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
      const response = await apiClient(`/go/list${qs ? `?${qs}` : ""}`);
      const data = await parseResponse(response);

      // Defensively handle nested { data: { sessions: { sessions, cursor } } }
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
   * GET /go/table?year=YYYY
   */
  async function fetchTable(year = getNowIST().year) {
    try {
      const response = await apiClient(`/go/table?year=${year}`);
      const body = await response.json().catch(() => ({}));

      if (response.ok && body.success && body.data?.table) {
        const { minutes, steps, distance } = body.data.table;
        fullTablesByYear.value[year] = {
          minutes: minutes || createEmptyYearTable(year).minutes,
          steps: steps || createEmptyYearTable(year).steps,
          distance: distance || createEmptyYearTable(year).distance,
        };
        return fullTablesByYear.value[year];
      }

      fullTablesByYear.value[year] = createEmptyYearTable(year);
      return fullTablesByYear.value[year];
    } catch {
      fullTablesByYear.value[year] = createEmptyYearTable(year);
      return fullTablesByYear.value[year];
    }
  }

  /**
   * POST /go/start
   * Payload: { fromDate, fromMinutes, mode: 'walk' | 'run' | 'mixed' }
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
      mode: customPayload?.mode || "walk",
    };

    const optimisticActive = {
      id: `temp-go-${Date.now()}`,
      fromDate: payload.fromDate,
      fromMinutes: payload.fromMinutes,
      toDate: null,
      toMinutes: null,
      mode: payload.mode,
      steps: null,
      distance: null,
      status: "active",
      _syncing: true,
    };
    activeSessionStore.setActive("movement", optimisticActive);

    try {
      const response = await apiClient("/go/start", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);
      const confirmed = await fetchCurrent();

      toastStore.success(
        "Movement Session Initialized",
        `${payload.mode.toUpperCase()} · Recording from ${minutesToTimeStr(payload.fromMinutes)} IST`,
        "LIVE",
      );
      return confirmed;
    } catch (err) {
      activeSessionStore.clearActive("movement");
      lastError.value = err.code;
      toastStore.error(
        "Failed to Start Movement",
        formatErrorMessage(err.code),
        "ERR",
      );
      throw err;
    }
  }

  /**
   * POST /go/complete
   * Payload: { goId, toDate, toMinutes, mode, steps?, distance? (meters) }
   */
  async function completeSession({ toDate, toMinutes, mode, steps, distance }) {
    const active = currentMovement.value;
    if (!active) {
      toastStore.error(
        "No Active Session",
        "No running movement session found",
        "ERR",
      );
      const err = new Error("GoSessionNotFound");
      err.code = "GoSessionNotFound";
      throw err;
    }

    const now = getNowIST();
    const parsedSteps =
      steps !== "" && steps != null ? Math.round(Number(steps)) : undefined;
    const parsedDistance =
      distance !== "" && distance != null ? Number(distance) : undefined;

    const payload = {
      goId: active.id,
      toDate: toISODateOnly(toDate || now.isoDate),
      toMinutes: toMinutes ?? now.minutes,
      mode: mode || active.mode || "walk",
      ...(parsedSteps != null ? { steps: parsedSteps } : {}),
      ...(parsedDistance != null ? { distance: parsedDistance } : {}),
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
      mode: payload.mode,
      steps: parsedSteps ?? null,
      distance: parsedDistance ?? null,
      status: "completed",
      _syncing: true,
    };

    activeSessionStore.clearActive("movement");
    sessions.value.unshift(completedOptimistic);
    adjustLocalTableStats(
      payload.toDate,
      duration,
      parsedSteps || 0,
      parsedDistance || 0,
    );

    try {
      const response = await apiClient("/go/complete", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);

      const distSuffix = parsedDistance
        ? ` · ${formatDistance(parsedDistance)}`
        : "";
      toastStore.success(
        "Movement Session Logged",
        `${formatDuration(duration, "compact")}${distSuffix} · ${payload.mode.toUpperCase()}`,
        "SAVED",
      );
      await fetchList();
    } catch (err) {
      sessions.value = sessions.value.filter((s) => s.id !== active.id);
      activeSessionStore.setActive("movement", active);
      adjustLocalTableStats(
        payload.toDate,
        -duration,
        -(parsedSteps || 0),
        -(parsedDistance || 0),
      );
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
   * POST /go/create
   */
  async function createSession({
    fromDate,
    toDate,
    fromMinutes,
    toMinutes,
    mode,
    steps,
    distance,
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
    const parsedSteps =
      steps !== "" && steps != null ? Math.round(Number(steps)) : undefined;
    const parsedDistance =
      distance !== "" && distance != null ? Number(distance) : undefined;

    const payload = {
      fromDate: toISODateOnly(fromDate),
      toDate: toISODateOnly(toDate),
      fromMinutes: Number(fromMinutes),
      toMinutes: Number(toMinutes),
      mode: mode || "walk",
      ...(parsedSteps != null ? { steps: parsedSteps } : {}),
      ...(parsedDistance != null ? { distance: parsedDistance } : {}),
    };

    const duration = calculateSessionDuration(
      payload.fromDate,
      payload.fromMinutes,
      payload.toDate,
      payload.toMinutes,
    );

    const tempId = `temp-create-go-${Date.now()}`;
    const optimisticEntry = {
      id: tempId,
      ...payload,
      steps: parsedSteps ?? null,
      distance: parsedDistance ?? null,
      status: "completed",
      _syncing: true,
    };

    sessions.value.unshift(optimisticEntry);
    adjustLocalTableStats(
      payload.toDate,
      duration,
      parsedSteps || 0,
      parsedDistance || 0,
    );

    try {
      const response = await apiClient("/go/create", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await parseResponse(response);

      const distSuffix = parsedDistance
        ? ` · ${formatDistance(parsedDistance)}`
        : "";
      toastStore.success(
        "Movement Entry Created",
        `${formatDuration(duration, "compact")}${distSuffix} archived`,
        "CREATE",
      );
      await fetchList();
    } catch (err) {
      sessions.value = sessions.value.filter((s) => s.id !== tempId);
      adjustLocalTableStats(
        payload.toDate,
        -duration,
        -(parsedSteps || 0),
        -(parsedDistance || 0),
      );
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
   * PATCH /go/update
   */
  async function updateSession({ goId, mode, steps, distance }) {
    const idx = sessions.value.findIndex((s) => s.id === goId);
    const backup = idx !== -1 ? { ...sessions.value[idx] } : null;

    const parsedSteps =
      steps !== "" && steps != null ? Math.round(Number(steps)) : null;
    const parsedDistance =
      distance !== "" && distance != null ? Number(distance) : null;

    if (idx !== -1) {
      sessions.value[idx] = {
        ...sessions.value[idx],
        mode: mode ?? sessions.value[idx].mode,
        steps: parsedSteps,
        distance: parsedDistance,
        _syncing: true,
      };
    }

    try {
      const response = await apiClient("/go/update", {
        method: "PATCH",
        body: JSON.stringify({
          goId,
          mode,
          steps: parsedSteps ?? undefined,
          distance: parsedDistance ?? undefined,
        }),
      });
      await parseResponse(response);
      if (idx !== -1) sessions.value[idx]._syncing = false;

      toastStore.success(
        "Movement Record Updated",
        `Mode: ${(mode || "").toUpperCase()}${parsedDistance ? ` · ${formatDistance(parsedDistance)}` : ""}`,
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
   * DELETE /go/:goId
   */
  async function deleteSession(goId) {
    const isDeletingActive = currentMovement.value?.id === goId;
    const activeBackup = isDeletingActive ? { ...currentMovement.value } : null;

    const idx = sessions.value.findIndex((s) => s.id === goId);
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

    if (isDeletingActive) activeSessionStore.clearActive("movement");
    if (idx !== -1) sessions.value.splice(idx, 1);
    if (listBackup?.status === "completed" && listBackup?.toDate) {
      adjustLocalTableStats(
        listBackup.toDate,
        -durationToSubtract,
        -(listBackup.steps || 0),
        -(listBackup.distance || 0),
      );
    }

    try {
      const response = await apiClient(`/go/${goId}`, {
        method: "DELETE",
      });
      await parseResponse(response);

      toastStore.success(
        isDeletingActive
          ? "Active Movement Aborted"
          : "Movement Record Deleted",
        isDeletingActive
          ? "Live timer discarded without logging"
          : "Entry permanently removed from archive",
        "DEL",
      );
    } catch (err) {
      if (isDeletingActive && activeBackup)
        activeSessionStore.setActive("movement", activeBackup);
      if (idx !== -1 && listBackup) sessions.value.splice(idx, 0, listBackup);
      if (listBackup?.status === "completed" && listBackup?.toDate) {
        adjustLocalTableStats(
          listBackup.toDate,
          durationToSubtract,
          listBackup.steps || 0,
          listBackup.distance || 0,
        );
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
    fullTablesByYear,
    minutesTablesByYear,
    lastError,
    currentMovement,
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
