import { addDays, startOfDay } from "date-fns";

export function getResetAtISO() {
  // reset at next local midnight
  const tomorrow = addDays(new Date(), 1);
  const reset = startOfDay(tomorrow);
  return reset.toISOString();
}

export function getDateKey() {
  // YYYY-MM-DD
  return new Date().toISOString().slice(0, 10);
}
