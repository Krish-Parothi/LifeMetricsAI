const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayIsoDate(): string {
  return toIsoDate(new Date());
}

export function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map((part) => Number.parseInt(part, 10));
  return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const date = parseIsoDate(isoDate);
  date.setDate(date.getDate() + deltaDays);
  return toIsoDate(date);
}

export function formatReadableDate(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  const dayName = SHORT_DAYS[date.getDay()] ?? "";
  const monthName = SHORT_MONTHS[date.getMonth()] ?? "";
  return `${dayName}, ${monthName} ${date.getDate()}`;
}

export function formatShortDay(isoDate: string): {
  dayLabel: string;
  dayNumber: number;
} {
  const date = parseIsoDate(isoDate);
  return {
    dayLabel: SHORT_DAYS[date.getDay()] ?? "",
    dayNumber: date.getDate(),
  };
}

export function getWeekStrip(anchorIsoDate: string): string[] {
  const date = parseIsoDate(anchorIsoDate);
  const jsDay = date.getDay(); // 0=Sun..6=Sat
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(date);
  monday.setDate(date.getDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(monday);
    next.setDate(monday.getDate() + index);
    return toIsoDate(next);
  });
}
