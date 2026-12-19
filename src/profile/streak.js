// Practice streak: days in a row on which you played a hand, finished a lesson, solved the daily
// puzzle or did a drill round. Kept on the profile as p.streak = { day, count, best } (local days).

/** Local day number (days since 1970 in the device's time zone). */
export function dayNumber(date = new Date()) {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}

/** Pure: the streak after practising on `today`. */
export function nextStreak(streak, today) {
  const s = streak || { day: null, count: 0, best: 0 };
  if (s.day === today) return s;
  const count = s.day === today - 1 ? s.count + 1 : 1;
  return { day: today, count, best: Math.max(s.best || 0, count) };
}

/** The streak as it stands today: a missed day shows 0 until you practise again. */
export function currentStreak(streak, today = dayNumber()) {
  if (!streak || streak.day == null) return 0;
  return streak.day >= today - 1 ? streak.count : 0;
}

export function markPracticeDay(store, date = new Date()) {
  store.update((p) => { p.streak = nextStreak(p.streak, dayNumber(date)); return p; });
}
