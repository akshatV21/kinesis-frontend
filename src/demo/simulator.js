import {
  getNowIST,
  toISODateOnly,
  toInputDateStr,
  validateSessionInterval,
  MIN_SLEEP_SESSION_MINUTES,
  MIN_CODING_SESSION_MINUTES,
  MIN_GO_SESSION_MINUTES,
} from "@/utils/datetime";
import { getPersonaByUsername } from "@/demo/config";
import {
  rebuildTablesFromSessions,
  shiftDateTimeIST,
} from "@/demo/generator";
import {
  loadPersonaState,
  savePersonaState,
  getDemoSession,
  setDemoSession,
  clearDemoSession,
} from "@/demo/storage";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function base64UrlEncode(obj) {
  const json = JSON.stringify(obj);
  const encoded = btoa(unescape(encodeURIComponent(json)));
  return encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function createDemoJwt(persona) {
  const header = base64UrlEncode({ alg: "HS256", typ: "JWT" });
  const payload = base64UrlEncode({
    id: persona.id,
    username: persona.username,
    firstName: persona.firstName,
    lastName: persona.lastName,
    role: persona.role,
    isDemo: true,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24,
  });
  return `${header}.${payload}.demo-signature`;
}

function decodeDemoJwt(token) {
  if (!token) return null;
  try {
    const part = token.split(".")[1];
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(escape(atob(base64))));
  } catch {
    return null;
  }
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(code, status = 400) {
  return jsonResponse({ success: false, error: code }, status);
}

function makeId(prefix) {
  return `demo-${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function parseUrl(endpoint) {
  const url = new URL(endpoint, "http://kinesis.demo");
  return {
    pathname: url.pathname,
    searchParams: url.searchParams,
  };
}

function parseBody(options) {
  if (!options?.body) return {};
  if (typeof options.body === "string") {
    try {
      return JSON.parse(options.body);
    } catch {
      return {};
    }
  }
  return options.body;
}

function hasAnyActiveSession(state) {
  return (
    state.sleepSessions.some((s) => s.status === "active") ||
    state.codingSessions.some((s) => s.status === "active") ||
    state.goSessions.some((s) => s.status === "active")
  );
}

function filterAndPaginateSessions(list, searchParams, extraPredicate = null) {
  const limit = Math.max(1, Number(searchParams.get("limit")) || 20);
  const cursor = searchParams.get("cursor");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const fromMinutes = searchParams.get("fromMinutes");
  const toMinutes = searchParams.get("toMinutes");
  const sort = searchParams.get("sort") === "asc" ? "asc" : "desc";

  const fromPure = from ? toInputDateStr(from) : null;
  const toPure = to ? toInputDateStr(to) : null;
  const minFromMins = fromMinutes != null && fromMinutes !== "" ? Number(fromMinutes) : null;
  const maxToMins = toMinutes != null && toMinutes !== "" ? Number(toMinutes) : null;

  let filtered = list.filter((s) => {
    if (s.status !== "completed" || !s.toDate) return false;
    if (extraPredicate && !extraPredicate(s)) return false;

    const toDatePure = toInputDateStr(s.toDate);
    if (fromPure && toDatePure < fromPure) return false;
    if (toPure && toDatePure > toPure) return false;
    if (minFromMins != null && s.fromMinutes < minFromMins) return false;
    if (maxToMins != null && (s.toMinutes ?? 0) > maxToMins) return false;

    return true;
  });

  filtered.sort((a, b) => {
    const cmp = a.toDate.localeCompare(b.toDate);
    if (cmp !== 0) return sort === "asc" ? cmp : -cmp;
    return b.id.localeCompare(a.id);
  });

  let startIndex = 0;
  if (cursor) {
    const idx = filtered.findIndex((s) => s.id === cursor);
    if (idx !== -1) startIndex = idx;
  }

  const slice = filtered.slice(startIndex, startIndex + limit + 1);
  let nextCursor = null;
  if (slice.length > limit) {
    const nextItem = slice.pop();
    nextCursor = nextItem.id;
  }

  return { sessions: slice, cursor: nextCursor };
}

function resolveUsername(token) {
  const payload = decodeDemoJwt(token);
  if (payload?.username) return payload.username;
  const session = getDemoSession();
  return session?.username || null;
}

export async function handleDemoAuthLogin({ username, password }) {
  await sleep(180);
  const persona = getPersonaByUsername(username);
  if (!persona || password !== persona.password) {
    return errorResponse("InvalidCredentials", 400);
  }

  // Ensure persona data is initialized in localStorage
  loadPersonaState(persona.username);
  setDemoSession(persona.username);

  return jsonResponse({
    success: true,
    data: { access: createDemoJwt(persona) },
  });
}

export async function handleDemoAuthRefresh() {
  await sleep(80);
  const session = getDemoSession();
  const persona = session ? getPersonaByUsername(session.username) : null;
  if (!persona) {
    return errorResponse("NoRefreshToken", 401);
  }

  loadPersonaState(persona.username);
  return jsonResponse({
    success: true,
    data: { access: createDemoJwt(persona) },
  });
}

export async function handleDemoAuthLogout() {
  await sleep(80);
  clearDemoSession();
  return jsonResponse({ success: true });
}

/**
 * Demo-only utility: shifts the active session start time backward by `deltaMinutes`
 * so portfolio visitors can immediately test the Start -> Complete flow without waiting 15-20m.
 */
export function fastForwardActiveDemoSession(username, deltaMinutes = 30) {
  const state = loadPersonaState(username);
  if (!state) return null;

  const collections = [
    { domain: "sleep", list: state.sleepSessions },
    { domain: "coding", list: state.codingSessions },
    { domain: "movement", list: state.goSessions },
  ];

  for (const { domain, list } of collections) {
    const active = list.find((s) => s.status === "active");
    if (active) {
      const shifted = shiftDateTimeIST(
        active.fromDate,
        active.fromMinutes,
        -Math.abs(deltaMinutes),
      );
      active.fromDate = shifted.isoDate;
      active.fromMinutes = shifted.minutes;
      savePersonaState(username, state);
      return { domain, session: { ...active } };
    }
  }

  return null;
}

export async function handleDemoRequest(endpoint, options = {}, accessToken = null) {
  const method = (options.method || "GET").toUpperCase();
  const { pathname, searchParams } = parseUrl(endpoint);
  const body = parseBody(options);

  // Auth routes
  if (pathname === "/auth/login" && method === "POST") {
    return handleDemoAuthLogin(body);
  }
  if (pathname === "/auth/refresh" && method === "POST") {
    return handleDemoAuthRefresh();
  }
  if (pathname === "/auth/logout" && method === "POST") {
    return handleDemoAuthLogout();
  }

  // Subtle realistic latency
  await sleep(method === "GET" ? 90 : 140);

  const username = resolveUsername(accessToken);
  if (!username) {
    return errorResponse("InvalidToken", 401);
  }

  const state = loadPersonaState(username);
  if (!state) {
    return errorResponse("InvalidToken", 401);
  }

  // ==========================================
  // SLEEP ENDPOINTS
  // ==========================================
  if (pathname === "/sleep/current" && method === "GET") {
    const active = state.sleepSessions.find((s) => s.status === "active");
    if (!active) return errorResponse("SleepSessionNotFound", 404);
    return jsonResponse({ success: true, data: { sleep: active } });
  }

  if (pathname === "/sleep/list" && method === "GET") {
    const quality = searchParams.get("quality");
    const schedule = searchParams.get("schedule");
    const result = filterAndPaginateSessions(
      state.sleepSessions,
      searchParams,
      (s) => {
        if (quality && s.quality !== quality) return false;
        if (schedule && s.schedule !== schedule) return false;
        return true;
      },
    );
    return jsonResponse({ success: true, data: result });
  }

  if (pathname === "/sleep/table" && method === "GET") {
    const year = Number(searchParams.get("year")) || getNowIST().year;
    const stats = state.sleepTables[year];
    if (!stats) return errorResponse("SleepTableNotFound", 404);
    return jsonResponse({
      success: true,
      data: { table: { id: `demo-sleep-tbl-${year}`, year, stats } },
    });
  }

  if (pathname === "/sleep/start" && method === "POST") {
    if (hasAnyActiveSession(state)) return errorResponse("SessionAlreadyActive", 400);
    const created = {
      id: makeId("slp"),
      fromDate: toISODateOnly(body.fromDate),
      toDate: null,
      fromMinutes: Number(body.fromMinutes),
      toMinutes: null,
      quality: null,
      schedule: null,
      status: "active",
    };
    state.sleepSessions.unshift(created);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/sleep/complete" && method === "POST") {
    const active = state.sleepSessions.find(
      (s) => s.id === body.sleepId && s.status === "active",
    );
    if (!active) return errorResponse("SleepSessionNotFound", 404);

    const toDate = toISODateOnly(body.toDate);
    const toMinutes = Number(body.toMinutes);
    const check = validateSessionInterval(
      active.fromDate,
      active.fromMinutes,
      toDate,
      toMinutes,
      MIN_SLEEP_SESSION_MINUTES,
    );
    if (!check.valid) return errorResponse("InvalidSessionTime", 400);

    active.toDate = toDate;
    active.toMinutes = toMinutes;
    active.quality = body.quality;
    active.schedule = body.schedule;
    active.status = "completed";

    rebuildTablesFromSessions(state);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/sleep/create" && method === "POST") {
    if (hasAnyActiveSession(state)) return errorResponse("SessionAlreadyActive", 400);
    const fromDate = toISODateOnly(body.fromDate);
    const toDate = toISODateOnly(body.toDate);
    const fromMinutes = Number(body.fromMinutes);
    const toMinutes = Number(body.toMinutes);

    const check = validateSessionInterval(
      fromDate,
      fromMinutes,
      toDate,
      toMinutes,
      MIN_SLEEP_SESSION_MINUTES,
    );
    if (!check.valid) return errorResponse("InvalidSessionTime", 400);

    state.sleepSessions.unshift({
      id: makeId("slp"),
      fromDate,
      toDate,
      fromMinutes,
      toMinutes,
      quality: body.quality,
      schedule: body.schedule,
      status: "completed",
    });

    rebuildTablesFromSessions(state);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/sleep/update" && method === "PATCH") {
    const target = state.sleepSessions.find((s) => s.id === body.sleepId);
    if (!target) return errorResponse("SleepSessionNotFound", 404);
    if (body.quality !== undefined) target.quality = body.quality;
    if (body.schedule !== undefined) target.schedule = body.schedule;
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname.startsWith("/sleep/") && method === "DELETE") {
    const sleepId = decodeURIComponent(pathname.slice("/sleep/".length));
    const idx = state.sleepSessions.findIndex((s) => s.id === sleepId);
    if (idx !== -1) {
      state.sleepSessions.splice(idx, 1);
      rebuildTablesFromSessions(state);
      savePersonaState(username, state);
    }
    return jsonResponse({ success: true });
  }

  // ==========================================
  // CODING ENDPOINTS
  // ==========================================
  if (pathname === "/coding/current" && method === "GET") {
    const active = state.codingSessions.find((s) => s.status === "active");
    if (!active) return errorResponse("CodingSessionNotFound", 404);
    return jsonResponse({ success: true, data: { session: active } });
  }

  if (pathname === "/coding/list" && method === "GET") {
    const type = searchParams.get("type");
    const result = filterAndPaginateSessions(
      state.codingSessions,
      searchParams,
      (s) => (!type ? true : s.type === type),
    );
    return jsonResponse({ success: true, data: { sessions: result } });
  }

  if (pathname === "/coding/table" && method === "GET") {
    const year = Number(searchParams.get("year")) || getNowIST().year;
    const stats = state.codingTables[year];
    if (!stats) return errorResponse("CodingTableNotFound", 404);
    return jsonResponse({
      success: true,
      data: { table: { id: `demo-coding-tbl-${year}`, year, stats } },
    });
  }

  if (pathname === "/coding/start" && method === "POST") {
    if (hasAnyActiveSession(state))
      return errorResponse("CodingSessionAlreadyActive", 400);
    state.codingSessions.unshift({
      id: makeId("cod"),
      fromDate: toISODateOnly(body.fromDate),
      toDate: null,
      fromMinutes: Number(body.fromMinutes),
      toMinutes: null,
      type: body.type || "work",
      notes: "",
      status: "active",
    });
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/coding/save" && method === "POST") {
    const target = state.codingSessions.find((s) => s.id === body.codingId);
    if (!target) return errorResponse("CodingSessionNotFound", 404);
    target.notes = body.notes ?? "";
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/coding/complete" && method === "POST") {
    const active = state.codingSessions.find(
      (s) => s.id === body.sessionId && s.status === "active",
    );
    if (!active) return errorResponse("CodingSessionNotFound", 404);

    const toDate = toISODateOnly(body.toDate);
    const toMinutes = Number(body.toMinutes);
    const check = validateSessionInterval(
      active.fromDate,
      active.fromMinutes,
      toDate,
      toMinutes,
      MIN_CODING_SESSION_MINUTES,
    );
    if (!check.valid) return errorResponse("InvalidSessionTime", 400);

    active.toDate = toDate;
    active.toMinutes = toMinutes;
    active.notes = body.notes ?? active.notes ?? "";
    active.type = body.type || active.type || "work";
    active.status = "completed";

    rebuildTablesFromSessions(state);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/coding/create" && method === "POST") {
    if (hasAnyActiveSession(state))
      return errorResponse("CodingSessionAlreadyActive", 400);
    const fromDate = toISODateOnly(body.fromDate);
    const toDate = toISODateOnly(body.toDate);
    const fromMinutes = Number(body.fromMinutes);
    const toMinutes = Number(body.toMinutes);

    const check = validateSessionInterval(
      fromDate,
      fromMinutes,
      toDate,
      toMinutes,
      MIN_CODING_SESSION_MINUTES,
    );
    if (!check.valid) return errorResponse("InvalidSessionTime", 400);

    state.codingSessions.unshift({
      id: makeId("cod"),
      fromDate,
      toDate,
      fromMinutes,
      toMinutes,
      type: body.type || "work",
      notes: body.notes || "",
      status: "completed",
    });

    rebuildTablesFromSessions(state);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/coding/update" && method === "PATCH") {
    const target = state.codingSessions.find((s) => s.id === body.sessionId);
    if (!target) return errorResponse("CodingSessionNotFound", 404);
    if (body.notes !== undefined) target.notes = body.notes;
    if (body.type !== undefined) target.type = body.type;
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname.startsWith("/coding/") && method === "DELETE") {
    const codingId = decodeURIComponent(pathname.slice("/coding/".length));
    const idx = state.codingSessions.findIndex((s) => s.id === codingId);
    if (idx !== -1) {
      state.codingSessions.splice(idx, 1);
      rebuildTablesFromSessions(state);
      savePersonaState(username, state);
    }
    return jsonResponse({ success: true });
  }

  // ==========================================
  // MOVEMENT (GO) ENDPOINTS
  // ==========================================
  if (pathname === "/go/current" && method === "GET") {
    const active = state.goSessions.find((s) => s.status === "active");
    if (!active) return errorResponse("GoSessionNotFound", 404);
    return jsonResponse({ success: true, data: { session: active } });
  }

  if (pathname === "/go/list" && method === "GET") {
    const mode = searchParams.get("mode");
    const result = filterAndPaginateSessions(
      state.goSessions,
      searchParams,
      (s) => (!mode ? true : s.mode === mode),
    );
    return jsonResponse({ success: true, data: { sessions: result } });
  }

  if (pathname === "/go/table" && method === "GET") {
    const year = Number(searchParams.get("year")) || getNowIST().year;
    const table = state.goTables[year];
    if (!table) return errorResponse("GoTableNotFound", 404);
    return jsonResponse({
      success: true,
      data: {
        table: {
          id: `demo-go-tbl-${year}`,
          year,
          minutes: table.minutes,
          steps: table.steps,
          distance: table.distance,
        },
      },
    });
  }

  if (pathname === "/go/start" && method === "POST") {
    if (hasAnyActiveSession(state))
      return errorResponse("GoSessionAlreadyActive", 400);
    state.goSessions.unshift({
      id: makeId("go"),
      fromDate: toISODateOnly(body.fromDate),
      toDate: null,
      fromMinutes: Number(body.fromMinutes),
      toMinutes: null,
      mode: body.mode || "walk",
      steps: null,
      distance: null,
      status: "active",
    });
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/go/complete" && method === "POST") {
    const active = state.goSessions.find(
      (s) => s.id === body.goId && s.status === "active",
    );
    if (!active) return errorResponse("GoSessionNotFound", 404);

    const toDate = toISODateOnly(body.toDate);
    const toMinutes = Number(body.toMinutes);
    const check = validateSessionInterval(
      active.fromDate,
      active.fromMinutes,
      toDate,
      toMinutes,
      MIN_GO_SESSION_MINUTES,
    );
    if (!check.valid) return errorResponse("InvalidSessionTime", 400);

    active.toDate = toDate;
    active.toMinutes = toMinutes;
    active.mode = body.mode || active.mode || "walk";
    active.steps = body.steps != null ? Math.round(Number(body.steps)) : null;
    active.distance = body.distance != null ? Number(body.distance) : null;
    active.status = "completed";

    rebuildTablesFromSessions(state);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/go/create" && method === "POST") {
    if (hasAnyActiveSession(state))
      return errorResponse("GoSessionAlreadyActive", 400);
    const fromDate = toISODateOnly(body.fromDate);
    const toDate = toISODateOnly(body.toDate);
    const fromMinutes = Number(body.fromMinutes);
    const toMinutes = Number(body.toMinutes);

    const check = validateSessionInterval(
      fromDate,
      fromMinutes,
      toDate,
      toMinutes,
      MIN_GO_SESSION_MINUTES,
    );
    if (!check.valid) return errorResponse("InvalidSessionTime", 400);

    state.goSessions.unshift({
      id: makeId("go"),
      fromDate,
      toDate,
      fromMinutes,
      toMinutes,
      mode: body.mode || "walk",
      steps: body.steps != null ? Math.round(Number(body.steps)) : null,
      distance: body.distance != null ? Number(body.distance) : null,
      status: "completed",
    });

    rebuildTablesFromSessions(state);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/go/update" && method === "PATCH") {
    const target = state.goSessions.find((s) => s.id === body.goId);
    if (!target) return errorResponse("GoSessionNotFound", 404);
    if (body.mode !== undefined) target.mode = body.mode;
    if (body.steps !== undefined) target.steps = body.steps;
    if (body.distance !== undefined) target.distance = body.distance;
    rebuildTablesFromSessions(state);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname.startsWith("/go/") && method === "DELETE") {
    const goId = decodeURIComponent(pathname.slice("/go/".length));
    const idx = state.goSessions.findIndex((s) => s.id === goId);
    if (idx !== -1) {
      state.goSessions.splice(idx, 1);
      rebuildTablesFromSessions(state);
      savePersonaState(username, state);
    }
    return jsonResponse({ success: true });
  }

  // ==========================================
  // IDEAS ENDPOINTS
  // ==========================================
  if (pathname === "/ideas/list" && method === "GET") {
    const limit = Math.max(1, Number(searchParams.get("limit")) || 10);
    const cursor = searchParams.get("cursor");
    const sorted = [...state.ideas].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );

    let startIndex = 0;
    if (cursor) {
      const idx = sorted.findIndex((item) => item.id === cursor);
      if (idx !== -1) startIndex = idx;
    }

    const slice = sorted.slice(startIndex, startIndex + limit + 1);
    let nextCursor = null;
    if (slice.length > limit) {
      const next = slice.pop();
      nextCursor = next.id;
    }

    return jsonResponse({
      success: true,
      data: { ideas: slice, cursor: nextCursor },
    });
  }

  if (pathname === "/ideas/create" && method === "POST") {
    const idea = {
      id: makeId("idea"),
      title: "No Title Added",
      idea: "",
      createdAt: new Date().toISOString(),
    };
    state.ideas.unshift(idea);
    savePersonaState(username, state);
    return jsonResponse({ success: true, data: { idea } });
  }

  if (pathname === "/ideas/update" && method === "PATCH") {
    const target = state.ideas.find((item) => item.id === body.ideaId);
    if (!target) return errorResponse("ideaNotFound", 404);
    target.title = body.title ?? target.title;
    target.idea = body.idea ?? target.idea;
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  if (pathname === "/ideas/delete" && method === "DELETE") {
    const ideaId = searchParams.get("ideaId");
    const idx = state.ideas.findIndex((item) => item.id === ideaId);
    if (idx === -1) return errorResponse("ideaNotFound", 404);
    state.ideas.splice(idx, 1);
    savePersonaState(username, state);
    return jsonResponse({ success: true });
  }

  return errorResponse("NotFound", 404);
}
