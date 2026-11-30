export function mergeMenu(fresh, previous, attemptedAt) {
  if (fresh.status !== 'unavailable' || !previous?.checkedAt) return { ...fresh, lastAttemptAt: attemptedAt };
  return {
    ...previous,
    status: 'stale',
    previousStatus: previous.previousStatus || previous.status,
    lastAttemptAt: attemptedAt,
    message: 'Последняя проверка не удалась. Ниже сохранённые данные предыдущей успешной загрузки; актуальность не подтверждена. ' + previous.message.replace(/^Последняя проверка не удалась\.[\s\S]*?актуальность не подтверждена\. /, '')
  };
}
