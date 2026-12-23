# EXPIM: управленческая аналитика

Прототип для продаж на Ozon и Wildberries: поступления, продажи, себестоимость по FIFO, прибыль, расходы и остатки.

## Запуск

Нужны Node.js 22.13 или новее и pnpm. Базу данных отдельно ставить не нужно: SQLite встроен в Node.js.

```bash
pnpm install
pnpm dev
```

Откройте http://localhost:3000. API работает на http://127.0.0.1:4000/api, порты 3000 и 4000 должны быть свободны.

При первом запуске база заполняется данными из задания. Вернуть их после своих изменений можно кнопкой «Вернуть исходные данные» внизу страницы.

Тесты: `pnpm test`. Собранная версия: `pnpm build && pnpm start`.

## Материалы

- [architecture.md](architecture.md): задание №1, архитектура и структура данных
- [answers.md](answers.md): задание №3, ответы на вопросы
- [breakdown.sql](apps/api/src/reports/sql/breakdown.sql): SQL-запрос отчёта, использует `sale_metrics` из [schema.sql](apps/api/src/database/schema.sql)
- [apps/api/test](apps/api/test): автоматические тесты
