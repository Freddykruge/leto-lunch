const weekdays = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница'];
export function menuForDate(stored, date = new Date()) {
  const result = { ...stored, offers: [...(stored.offers || [])] };
  if (!stored.weekly || stored.status === 'changed' || stored.status === 'unavailable') return result;
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Moscow', weekday: 'short' }).format(date);
  const index = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(name);
  result.offers.push(index < 0
    ? { title: 'Сегодня выходной', detail: 'Опубликованное меню ланчей рассчитано на будние дни. Возможность заказа уточняйте в ресторане.' }
    : { title: weekdays[index] + ' — по опубликованному меню', detail: stored.weekly[index] + ' Наличие на конкретную дату не подтверждено.' });
  return result;
}
export function dataAgeMessage(checkedAt, now = Date.now()) {
  const time = Date.parse(checkedAt);
  if (!Number.isFinite(time)) return 'Нет подтверждённого времени проверки.';
  if (now - time > 24 * 60 * 60 * 1000) return 'Данные проверялись больше суток назад. Сегодняшняя актуальность не подтверждена.';
  return '';
}
