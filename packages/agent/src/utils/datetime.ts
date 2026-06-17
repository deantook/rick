export const DEFAULT_TIMEZONE = "Asia/Shanghai";

/** YYYY-MM-DD in the given timezone */
export function localDateString(
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);
}

/** Human-readable datetime for LLM prompts */
export function formatPromptDateTime(
  date = new Date(),
  timeZone = DEFAULT_TIMEZONE,
): string {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone,
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/** Midnight at the start of the calendar day in Asia/Shanghai */
export function startOfLocalDay(
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): Date {
  const ymd = localDateString(date, timeZone);
  return zonedDateTime(ymd, "00:00:00", timeZone);
}

/** End of calendar day in local timezone */
export function endOfLocalDay(
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): Date {
  const ymd = localDateString(date, timeZone);
  return zonedDateTime(ymd, "23:59:59", timeZone);
}

export function addLocalDays(
  date: Date,
  days: number,
  timeZone = DEFAULT_TIMEZONE,
): Date {
  const start = startOfLocalDay(date, timeZone);
  return new Date(start.getTime() + days * 86_400_000);
}

export function toTickTickISO(
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): string {
  const ymd = localDateString(date, timeZone);
  const offset = timeZone === "Asia/Shanghai" ? "+08:00" : "Z";
  const start = startOfLocalDay(date, timeZone);
  if (date.getTime() === start.getTime()) {
    return `${ymd}T00:00:00${offset}`;
  }
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(/\s/g, "");
  return `${ymd}T${time}${offset}`;
}

/** Start of the calendar day as ISO 8601 with local offset */
export function toLocalDayStartISO(
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): string {
  const ymd = localDateString(date, timeZone);
  const offset = timeZone === "Asia/Shanghai" ? "+08:00" : "Z";
  return `${ymd}T00:00:00${offset}`;
}

/** Exclusive end boundary for a calendar day query */
export function toLocalDayEndExclusiveISO(
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): string {
  return toLocalDayStartISO(addLocalDays(date, 1, timeZone), timeZone);
}

export type DateRange = { start: Date; end: Date; label: string };

/** Infer query range from user message (Asia/Shanghai calendar dates) */
export function resolveDateRangeFromMessage(
  message: string,
  timeZone = DEFAULT_TIMEZONE,
): DateRange | null {
  const now = new Date();

  if (/今天|今日/.test(message)) {
    const ymd = localDateString(now, timeZone);
    return {
      start: startOfLocalDay(now, timeZone),
      end: startOfLocalDay(now, timeZone),
      label: `今日 (${ymd})`,
    };
  }

  if (/明天/.test(message)) {
    const day = addLocalDays(now, 1, timeZone);
    const ymd = localDateString(day, timeZone);
    return {
      start: startOfLocalDay(day, timeZone),
      end: startOfLocalDay(day, timeZone),
      label: `明日 (${ymd})`,
    };
  }

  if (/后天/.test(message)) {
    const day = addLocalDays(now, 2, timeZone);
    const ymd = localDateString(day, timeZone);
    return {
      start: startOfLocalDay(day, timeZone),
      end: startOfLocalDay(day, timeZone),
      label: `后天 (${ymd})`,
    };
  }

  if (/本周|这周/.test(message)) {
    const start = startOfLocalDay(now, timeZone);
    const end = addLocalDays(start, 6, timeZone);
    return {
      start,
      end,
      label: `本周 (${localDateString(start, timeZone)} ~ ${localDateString(end, timeZone)})`,
    };
  }

  return null;
}

function zonedDateTime(
  ymd: string,
  time: string,
  timeZone: string,
): Date {
  // MVP: Asia/Shanghai is fixed UTC+8
  if (timeZone === "Asia/Shanghai") {
    return new Date(`${ymd}T${time}+08:00`);
  }
  return new Date(`${ymd}T${time}Z`);
}
