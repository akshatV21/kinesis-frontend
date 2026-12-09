export const IST_TIMEZONE = "Asia/Kolkata";
export const MINUTES_IN_A_DAY = 1440;
export const MIN_SLEEP_SESSION_MINUTES = 15;
export const MIN_CODING_SESSION_MINUTES = 20;
export const MIN_GO_SESSION_MINUTES = 15;

/**
 * Extracts current (or given) Date & Time parts strictly in IST (Asia/Kolkata).
 */
export function getNowIST(now = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(now);
  const getPart = (type) =>
    parseInt(parts.find((p) => p.type === type).value, 10);

  const year = getPart("year");
  const month = getPart("month");
  const day = getPart("day");
  const hour = getPart("hour");
  const minute = getPart("minute");
  const second = getPart("second");

  const inputDate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    minutes: hour * 60 + minute, // Total minutes since midnight (0 - 1439)
    inputDate, // "YYYY-MM-DD" for <input type="date">
    isoDate: `${inputDate}T00:00:00.000Z`, // Full ISO-8601 for NestJS/Prisma @db.Date
  };
}

/**
 * Converts any date input ('YYYY-MM-DD', ISO string, Date, or getNowIST object)
 * into a pure ISO-8601 midnight string ("YYYY-MM-DDT00:00:00.000Z") for the backend.
 */
export function toISODateOnly(val) {
  if (!val) return null;

  if (typeof val === "object" && val.year && val.month && val.day) {
    const y = val.year;
    const m = String(val.month).padStart(2, "0");
    const d = String(val.day).padStart(2, "0");
    return `${y}-${m}-${d}T00:00:00.000Z`;
  }

  if (typeof val === "string") {
    const match = val.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) {
      return `${match[1]}T00:00:00.000Z`;
    }
  }

  return getNowIST(new Date(val)).isoDate;
}

/**
 * Extracts "YYYY-MM-DD" for HTML <input type="date"> and calendar math.
 */
export function toInputDateStr(val) {
  if (!val) return "";
  if (typeof val === "string") {
    const match = val.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  if (typeof val === "object" && val.year && val.month && val.day) {
    return `${val.year}-${String(val.month).padStart(2, "0")}-${String(val.day).padStart(2, "0")}`;
  }
  return getNowIST(new Date(val)).inputDate;
}

/**
 * Converts minutes from midnight (0..1439) -> "HH:mm" (24h) or "hh:mm AM/PM" (12h)
 */
export function minutesToTimeStr(totalMinutes, use12Hour = false) {
  if (totalMinutes == null || Number.isNaN(totalMinutes)) return "--:--";
  const normalized =
    ((Math.floor(totalMinutes) % MINUTES_IN_A_DAY) + MINUTES_IN_A_DAY) %
    MINUTES_IN_A_DAY;
  const hours24 = Math.floor(normalized / 60);
  const mins = normalized % 60;

  if (!use12Hour) {
    return `${String(hours24).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  }

  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${String(hours12).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${period}`;
}

/**
 * Converts "HH:mm" input value -> minutes from midnight (0 - 1439)
 */
export function timeStrToMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(":")) return 0;
  const [h, m] = timeStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Pure calendar day difference between two dates (toDate - fromDate)
 */
export function differenceInCalendarDays(toDateVal, fromDateVal) {
  const toPure = toInputDateStr(toDateVal);
  const fromPure = toInputDateStr(fromDateVal);
  if (!toPure || !fromPure) return 0;

  const [toY, toM, toD] = toPure.split("-").map(Number);
  const [fromY, fromM, fromD] = fromPure.split("-").map(Number);

  const utcTo = Date.UTC(toY, toM - 1, toD);
  const utcFrom = Date.UTC(fromY, fromM - 1, fromD);

  return Math.round((utcTo - utcFrom) / (1000 * 60 * 60 * 24));
}

/**
 * Exact replica of backend duration formula:
 * sessionMinutes = daysDiff * 1440 - fromMinutes + toMinutes
 */
export function calculateSessionDuration(
  fromDate,
  fromMinutes,
  toDate,
  toMinutes,
) {
  if (!fromDate || fromMinutes == null || !toDate || toMinutes == null)
    return 0;
  const daysDiff = differenceInCalendarDays(toDate, fromDate);
  return daysDiff * MINUTES_IN_A_DAY - fromMinutes + toMinutes;
}

/**
 * Validates start & end date/minutes before sending to backend
 */
export function validateSessionInterval(
  fromDate,
  fromMinutes,
  toDate,
  toMinutes,
  minMinutes = MIN_SLEEP_SESSION_MINUTES,
) {
  const daysDiff = differenceInCalendarDays(toDate, fromDate);
  if (daysDiff < 0) {
    return {
      valid: false,
      error: "End date cannot be earlier than start date",
    };
  }
  const totalMinutes = calculateSessionDuration(
    fromDate,
    fromMinutes,
    toDate,
    toMinutes,
  );
  if (totalMinutes < minMinutes) {
    return {
      valid: false,
      error: `Session must be at least ${minMinutes} minutes long`,
    };
  }
  return { valid: true, durationMinutes: totalMinutes };
}

/**
 * Formats a duration in minutes (e.g. 465) -> "07h 45m" or "7:45"
 */
export function formatDuration(durationMinutes, style = "compact") {
  if (durationMinutes == null || durationMinutes < 0)
    return style === "clock" ? "0:00" : "00h 00m";
  const h = Math.floor(durationMinutes / 60);
  const m = Math.floor(durationMinutes % 60);

  if (style === "clock") {
    return `${h}:${String(m).padStart(2, "0")}`;
  }
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}

/**
 * Formats any ISO or YYYY-MM-DD date into archival display format, e.g. "16 Nov 2026"
 */
export function formatArchivalDate(dateVal) {
  const pure = toInputDateStr(dateVal);
  if (!pure) return "—";
  const [y, m, d] = pure.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDayOfYearIndex(dateVal) {
  const pure = toInputDateStr(dateVal);
  const [y, m, d] = pure.split("-").map(Number);
  const start = Date.UTC(y, 0, 0);
  const current = Date.UTC(y, m - 1, d);
  return Math.floor((current - start) / (1000 * 60 * 60 * 24));
}

// Append to the bottom of src/utils/datetime.js:

/**
 * Formats distance stored in meters:
 * < 1000m -> "850 m"
 * >= 1000m -> "3.45 km" (trims unnecessary trailing zeros)
 */
export function formatDistance(meters) {
  if (meters == null || Number.isNaN(Number(meters)) || Number(meters) <= 0)
    return "—";
  const val = Number(meters);
  if (val < 1000) {
    return `${Math.round(val)} m`;
  }
  const km = Number((val / 1000).toFixed(2));
  return `${km} km`;
}

/**
 * Formats step counts cleanly (e.g. 5420 -> "5,420")
 */
export function formatSteps(steps) {
  if (steps == null || Number.isNaN(Number(steps)) || Number(steps) <= 0)
    return "—";
  return Math.round(Number(steps)).toLocaleString("en-US");
}

/**
 * Computes average pace in min/km (e.g., "5'42\" /km") from meters & minutes
 */
export function formatPace(distanceMeters, durationMinutes) {
  if (
    !distanceMeters ||
    distanceMeters <= 0 ||
    !durationMinutes ||
    durationMinutes <= 0
  ) {
    return null;
  }
  const km = distanceMeters / 1000;
  const minsPerKm = durationMinutes / km;
  if (!Number.isFinite(minsPerKm) || minsPerKm > 60) return null;

  const wholeMins = Math.floor(minsPerKm);
  const secs = Math.round((minsPerKm - wholeMins) * 60);
  if (secs === 60) {
    return `${wholeMins + 1}'00" /km`;
  }
  return `${wholeMins}'${String(secs).padStart(2, "0")}" /km`;
}
