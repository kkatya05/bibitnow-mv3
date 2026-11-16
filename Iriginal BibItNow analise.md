## Оригинальный BibItNow!: что изучено

### Исходники и лицензия
- **Основной репозиторий (сайт-адаптеры):** https://github.com/bcirce/bibitnow [reference:0]
- **Репозиторий автора (основной код):** https://github.com/Langenscheiss/bibitnow [reference:1]
- **Лицензия:** **Mozilla Public License 2.0 (MPL-2.0)** [reference:2][reference:3]
  > ⚠️ Важно: MPL-2.0 — копилефт-лицензия на уровне файлов. Код можно использовать в проекте, но при распространении изменённых файлов их исходники должны оставаться открытыми. Перед переносом любых файлов из upstream нужна проверка совместимости (это уже отмечено в `docs/compatibility.md`).

### Поддерживаемые сайты
- **Крупные издатели:** Nature, Science, Elsevier, Springer [reference:4][reference:5]
- **Научные базы:** PubMed, Scopus [reference:6]
- **Открытые архивы:** arXiv [reference:7]
- **Книги:** Google Books, Amazon (раздел книг) [reference:8]
- **Новости и произвольные сайты:** страницы с JSON-LD (schema.org) [reference:9]
- **Общий случай:** любой сайт с корректными `meta`-тегами (Highwire `citation_*`, Dublin Core, OpenGraph) [reference:10]

### Функции
- **Форматы вывода:** BibTeX, RIS, EndNote, APA, MLA, (B)Arnold S. и пользовательские форматы [reference:11][reference:12]
- **Способы доставки:** буфер обмена, скачивание файла, открытие в программе по выбору [reference:13]
- **Горячие клавиши:** `Alt+C` (попап), `Alt+W` (копировать), `Alt+Q` (скачать) по умолчанию [reference:14]
- **Специально для BibTeX:**
  - выбор поля и количества авторов,
  - настройка `bibkey`,
  - сокращение названий журналов,
  - экранирование LaTeX-спецсимволов,
  - сохранение math mode [reference:15]
- **PDF fallback:** если статья открыта как PDF, расширение может подгрузить страницу абстракта [reference:16]
- **Динамическая загрузка цитат:** на некоторых сайтах адаптер сам вызывает «экспорт» сайта (CSS-селекторы + preformatter’ы) [reference:17]

### Что ломается на Manifest V3
- **Оригинал использует Manifest V2** [reference:18]. На современных Chrome (с версии 139+ Canary) расширение **не работает** из-за отказа от MV2 .
- **Основные точки отказа при миграции на MV3:**
  1. **Фоновые страницы** (persistent background page) → в MV3 заменяются на service worker. Логика, которая держала состояние в памяти между событиями, требует переписывания.
  2. **`chrome.extension.getBackgroundPage()`** и прямые обращения к фоновому контексту больше не работают.
  3. **Удалённые скрипты и `eval`** запрещены в MV3. Если адаптеры сайтов подгружали код динамически — это нужно переводить в статические модули.
  4. **`webRequest`** (блокирующий) заменён на `declarativeNetRequest`. Динамическая загрузка цитат через перехват запросов может потребовать пересмотра.
  5. **`chrome.tabs.executeScript`** → `chrome.scripting.executeScript` (в проекте уже используется корректно).
  6. **Хранение состояния между пробуждениями service worker** — нужно `chrome.storage` вместо глобальных переменных.

### Что уже сделано в `bibitnow-mv3`
- Переход на MV3 (`manifest_version: 3`, module service worker) 【`manifest.config.ts`】.
- Транспорт `popup → background → scripting.executeScript` с guard-функциями 【`src/background/capture.ts`, `src/content/messages.ts`】.
- Детерминированные экстракторы (`meta` + `jsonld`) и форматтер BibTeX с уникальными ключами 【`src/core/extractors/`, `src/core/formatters/bibtex.ts`】.
- Пока **не реализованы:** RIS/EndNote/APA/MLA, сайт-специфичные адаптеры, PDF fallback, динамическая загрузка цитат, AI-фолбэк (см. `docs/compatibility.md`).
