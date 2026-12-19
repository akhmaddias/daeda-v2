export const weekdays = /** @type {const} */ ([
  'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday',
]);

const almatyWeekday = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  timeZone: 'Asia/Almaty',
});

const almatyDate = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Almaty',
});

/** @param {Date} now @param {number} offset */
export function getMenuDate(now, offset) {
  const date = new Date(`${almatyDate.format(now)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

/** @param {string} host */
export function getMenuDayOptions(host, now = new Date()) {
  const today = almatyWeekday.format(now).toLowerCase();
  const todayIndex = weekdays.findIndex((weekday) => weekday === today);
  const offsets = host.toLowerCase() === 'menu.daeda.kz' ? /** @type {const} */ ([0, 1]) : /** @type {const} */ ([1]);

  return offsets.map((offset) => ({
    offset,
    weekday: weekdays[(todayIndex + offset) % weekdays.length],
  }));
}
