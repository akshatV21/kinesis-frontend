import { defineStore } from "pinia";
import { ref, computed } from "vue";
import {
  getNowIST,
  calculateSessionDuration,
  formatDuration,
  minutesToTimeStr,
  formatArchivalDate,
} from "@/utils/datetime";

export const useActiveSessionStore = defineStore("activeSession", () => {
  // 'sleep' | 'coding' | 'movement' | null
  const activeType = ref(null);
  const activeSession = ref(null);

  // Controls which completion modal is open globally ('sleep' | 'coding' | 'movement' | null)
  const completionModalDomain = ref(null);

  // Live IST clock updated every 1 second when a session is active
  const nowIST = ref(getNowIST());
  let tickerId = null;

  function tick() {
    nowIST.value = getNowIST();
  }

  function startTicker() {
    if (tickerId) return;
    tick();
    tickerId = setInterval(tick, 1000);
  }

  function stopTicker() {
    if (tickerId) {
      clearInterval(tickerId);
      tickerId = null;
    }
  }

  const hasActiveSession = computed(() =>
    Boolean(activeType.value && activeSession.value),
  );

  // Total elapsed minutes (matches backend formula)
  const elapsedMinutes = computed(() => {
    if (!activeSession.value) return 0;
    const { fromDate, fromMinutes } = activeSession.value;
    const { isoDate: curDate, minutes: curMinutes } = nowIST.value;
    return Math.max(
      0,
      calculateSessionDuration(fromDate, fromMinutes, curDate, curMinutes),
    );
  });

  // Live HH:MM:SS stopwatch readout for the hardware deck
  const liveStopwatch = computed(() => {
    if (!hasActiveSession.value) return "00:00:00";
    const totalMins = elapsedMinutes.value;
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    const secs = nowIST.value.second || 0;
    return [
      String(hours).padStart(2, "0"),
      String(mins).padStart(2, "0"),
      String(secs).padStart(2, "0"),
    ].join(":");
  });

  const formattedElapsed = computed(() =>
    formatDuration(elapsedMinutes.value, "compact"),
  );
  const formattedElapsedClock = computed(() =>
    formatDuration(elapsedMinutes.value, "clock"),
  );

  const formattedStartSummary = computed(() => {
    if (!activeSession.value) return "No active telemetry";
    const time = minutesToTimeStr(activeSession.value.fromMinutes, false);
    const date = formatArchivalDate(activeSession.value.fromDate);
    return `Started ${time} IST · ${date}`;
  });

  function setActive(type, sessionData) {
    activeType.value = type;
    activeSession.value = sessionData;
    startTicker();
  }

  function clearActive(type = null) {
    if (!type || activeType.value === type) {
      activeType.value = null;
      activeSession.value = null;
      completionModalDomain.value = null;
      stopTicker();
    }
  }

  function openCompletionModal() {
    if (activeType.value) {
      console.log("Opening completion modal for", activeType.value);
      completionModalDomain.value = activeType.value;
    }
  }

  function closeCompletionModal() {
    completionModalDomain.value = null;
  }

  function assertCanStart() {
    if (hasActiveSession.value) {
      const err = new Error("SessionAlreadyActive");
      err.code = "SessionAlreadyActive";
      err.activeType = activeType.value;
      throw err;
    }
  }

  return {
    activeType,
    activeSession,
    completionModalDomain,
    nowIST,
    hasActiveSession,
    elapsedMinutes,
    liveStopwatch,
    formattedElapsed,
    formattedElapsedClock,
    formattedStartSummary,
    setActive,
    clearActive,
    openCompletionModal,
    closeCompletionModal,
    assertCanStart,
  };
});
