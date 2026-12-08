export function createDailyRefreshGate() {
  let attempted: string | null = null;
  return {
    mark(day: string) {
      attempted = day;
    },
    take(displayedDay: string | null, today: string) {
      if (!displayedDay || displayedDay === today || attempted === today)
        return false;
      attempted = today;
      return true;
    },
  };
}
