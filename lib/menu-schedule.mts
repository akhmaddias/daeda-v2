export const weekdays = [
  'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday',
] as const;

const almatyWeekday = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  timeZone: 'Asia/Almaty',
});

export function getMenuDayOptions(host: string, now = new Date()) {
  const today = almatyWeekday.format(now).toLowerCase();
  const todayIndex = weekdays.findIndex((weekday) => weekday === today);
  const offsets = host.toLowerCase() === 'menu.daeda.kz' ? [0, 1] as const : [1] as const;

  return offsets.map((offset) => ({
    offset,
    weekday: weekdays[(todayIndex + offset) % weekdays.length],
  }));
}
