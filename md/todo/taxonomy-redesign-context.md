# MetaHunt Taxonomy Architecture & Evolution Context

**Дата складання:** 2026-10-12  
**Призначення:** Контекстний документ для продовження роботи над архітектурою таксономії MetaHunt (фіксація фактів, поточних механік, проблеми мерджів/склейок та архітектурних опцій без нав'язування висновків).

---

## 1. Ключові файли та посилання в репозиторії

### Документація та архітектурні рішення (ADR)
- [`ARCHITECTURE.md`](file:///home/maxxik/solo/ARCHITECTURE.md#L86-L177) — Загальна системна мапа модулів MetaHunt (`ingest`, `extract`, `dedupe`, `market`, `profile`, `match`, `pack`, `alerts`, `outcome`).
- [`0014-skill-graph-and-the-lab.md`](file:///home/maxxik/solo/metahunt_solo/md/journal/decisions/0014-skill-graph-and-the-lab.md#L94-L100) — ADR 0014: аналіз плоскої таксономії та виявлення ~120 пар субсумцій (SQLAlchemy $\to$ Python, Pinia $\to$ Vue.js тощо), де злиття знищує інформацію.
- [`taxonomy-role-v2.md`](file:///home/maxxik/solo/metahunt_solo/md/journal/migrations/taxonomy-role-v2.md#L30-L54) — Історія та аудит болю від каскадних мерджів (як видалення ноди ламає `track_nodes`, `node_tech_meta`, URL-слаги, вектори дедупу та підписки).
- [`taxonomy-implication-graph.md`](file:///home/maxxik/solo/metahunt_solo/md/journal/migrations/taxonomy-implication-graph.md#L450-L562) — Проєкт графа імплікацій (MET-27), опис проблеми сирих UUID у `subscriptions.params`, механізм directional implication.
- [`taxonomy-kind-map.md`](file:///home/maxxik/solo/metahunt_solo/md/journal/migrations/taxonomy-kind-map.md#L8-L35) — Введення ортогональної колонки `nodes.kind` (`TECH`, `CONCEPT`, `SOFT`) для розмежування сутності навички та її відображення у фільтрах.

### Схема бази даних
- [`nodes.ts`](file:///home/maxxik/solo/metahunt_solo/libs/database/src/schema/nodes.ts) — Таблиця `nodes` (`id` UUID, `type` ROLE/SKILL/DOMAIN, `canonical_name`, `slug`, `status` NEW/VERIFIED/HIDDEN, `kind` TECH/CONCEPT/SOFT).
- [`node-aliases.ts`](file:///home/maxxik/solo/metahunt_solo/libs/database/src/schema/node-aliases.ts) — Таблиця `node_aliases` (`id`, `name`, `type`, `node_id`).
- [`vacancy-nodes.ts`](file:///home/maxxik/solo/metahunt_solo/libs/database/src/schema/vacancy-nodes.ts) — Таблиця `vacancy_nodes` (`vacancy_id`, `node_id`, `is_required`, `requirement_group`).
- [`position-nodes.ts`](file:///home/maxxik/solo/metahunt_solo/libs/database/src/schema/position-nodes.ts) — В'юшка `position_nodes`, що проєктує `vacancy_nodes` канонічних вакансій на рівень позиції.
- [`rss-records.ts`](file:///home/maxxik/solo/metahunt_solo/libs/database/src/schema/rss-records.ts#L27) — Таблиця `rss_records` з колонкою `extracted_data` (JSONB).
- [`extraction-artifacts.ts`](file:///home/maxxik/solo/metahunt_solo/libs/database/src/schema/extraction-artifacts.ts#L16) — Таблиця `extraction_artifacts` з колонкою `data` (JSONB) та метаданими BAML-екстракції.
- [`node-slug-aliases.ts`](file:///home/maxxik/solo/metahunt_solo/libs/database/src/schema/node-slug-aliases.ts) — Таблиця аліасів для збереження URL-редиректів при перейменуванні/злитті.

### Логіка сервісів та пайплайнів
- [`nodes.json`](file:///home/maxxik/solo/metahunt_solo/libs/database/seeds/data/nodes.json#L289-L298) — Початковий сід таксономії (тут відбулося склеювання `.NET` з `ASP.NET Core`).
- [`taxonomy.service.ts`](file:///home/maxxik/solo/metahunt_solo/apps/etl/src/admin/taxonomy/taxonomy.service.ts#L581-L741) — Поточна реалізація `mergeInto` та `renameNode`.
- [`node-resolver.service.ts`](file:///home/maxxik/solo/metahunt_solo/apps/etl/src/02-enrich/loader/services/node-resolver.service.ts#L15-L33) — Логіка резолвінгу нормалізованого рядка в `node_id` через `node_aliases` або створення нової ноди зі статусом `NEW`.
- [`vacancy-loader.service.ts`](file:///home/maxxik/solo/metahunt_solo/apps/etl/src/02-enrich/loader/services/vacancy-loader.service.ts#L107-L152) — `resolveSkillLinks`: як рядки з `extractedData` перетворюються на посилання `vacancy_nodes`.
- [`vacancy.repository.ts`](file:///home/maxxik/solo/metahunt_solo/apps/etl/src/02-enrich/loader/repositories/vacancy.repository.ts#L163-L180) — `replaceSkills`: перезапис зв'язків у `vacancy_nodes`.
- [`score.sql.ts`](file:///home/maxxik/solo/metahunt_solo/apps/etl/src/03-discovery/score/score.sql.ts#L22-L90) — Логіка SQL-скорингу (порівняння `cand.node_id` з `position_nodes.node_id`).

---

## 2. Поточний життєвий цикл навички в системі

1. **Ingest**: Початковий збір оголошень (DOU, Djinni) зберігається в `rss_records`.
2. **Extraction (LLM / BAML)**:
   - LLM аналізує текст і повертає структуру з текстовими назвами навичок у масивах `skills.required` та `skills.optional` (наприклад, `["C#", "ASP.NET Core", "PostgreSQL"]`).
   - Сирий результат персистентно записується в `rss_records.extracted_data` та `extraction_artifacts.data`.
3. **Loading / Resolution**:
   - `VacancyLoaderService` викликає `NodeResolverService.resolve("SKILL", name)`.
   - Назва нормалізується (`normalizeAliasName`: lowercase, видалення пробілів і розділових знаків `\s _ . / -`).
   - Пошук у `node_aliases`:
     - Якщо знайдено — повертається існуючий `node_id`.
     - Якщо не знайдено — створюється новий рядок у `nodes` зі статусом `NEW`, і нормалізований рядок записується в `node_aliases`.
4. **Persistence зв'язків**:
   - Зв'язки зберігаються в `vacancy_nodes (vacancy_id, node_id, is_required, requirement_group)`.
5. **Read Model & Matching**:
   - В'юшка `position_nodes` з'єднує `unique_vacancies` з `vacancy_nodes` канонічної вакансії.
   - Скорер (`score.sql.ts`) виконує перетин множини `candidate_nodes` та `position_nodes` суто за рівністю `node_id`.

---

## 3. Чому операція «Merge» наразі зачіпає значну частину застосунку

Операція `TaxonomyService.mergeInto(sourceId, targetId)` є **фізично деструктивною**:

1. **Фізичне видалення ноди**:
   - Виконується `DELETE FROM nodes WHERE id = sourceId`.
   - Вимагає каскадного оновлення або попереднього ручного перепосилання у 7 пов'язаних таблицях:
     - `node_aliases` (перенесення аліасів, уникнення конфліктів унікальності).
     - `vacancy_nodes` (видалення колізій складеного PK `(vacancy_id, node_id)`, потім апдейт).
     - `vacancies` (`role_node_id`, `domain_node_id`).
     - `candidate_nodes` (резюме кандидатів).
     - `track_nodes` (пресети напрямків/треків).
     - `node_tech_meta` (перенесення класифікації `stack`/`is_core`/`generic`).
     - `node_slug_aliases` (перенесення URL-слагів для збереження 308-redirects).
2. **Незв'язані JSONB-структури**:
   - `subscriptions.params` містить масиви сирих UUID (`roleIds`, `skillIds`, `excludedSkillIds`) без зовнішніх ключів у БД.
   - Видалення ноди залишає мертві UUID у підписках, через що фільтри Telegram-сповіщень тихо втрачають чутливість, якщо не відпрацював `SubscriptionRepairService`.
3. **Інвалідація похідних даних та ембедінгів**:
   - `buildEmbeddingText` включає канонічні назви ролей та навичок у текстове представлення вакансії. Зміна назви чи об'єднання ноди змінює `embedding_source_hash`, що вимагає повторної генерації векторів або може зміщувати кластери дедуплікації.
   - Потрібен перезапуск підрахунку `node_stats` (IDF-ваги), `track_node_stats` та матеріалізованих в'юшок коокурентності (`node_skill_cooc`).
4. **Незворотна втрата ентропії (Information Loss)**:
   - Після перенесення зв'язків у `vacancy_nodes` інформація про те, яка конкретно навичка стояла в первинному оголошенні (наприклад, `ASP.NET Core` чи `.NET`), у реляційному шарі повністю стирається. Розділити їх назад засобами тільки `vacancy_nodes` неможливо.

---

## 4. Склеєні скіли (Кейс `.NET` та `ASP.NET Core`): факти та механізм виправлення

### Факти
- У файлі [`nodes.json` (рядки 289–298)](file:///home/maxxik/solo/metahunt_solo/libs/database/seeds/data/nodes.json#L289-L298):
  ```json
  {
    "name": ".NET",
    "aliases": [
      ".net",
      "dotnet",
      "asp.net",
      "asp net",
      "ASP.NET Core",
      "aspnet core",
      "aspnetcore"
    ]
  }
  ```
- Аналогічні склейки зафіксовані для:
  - `GIT`: аліаси `GitHub`, `GitLab`, `Bitbucket`, `Git Flow`.
  - `SQL`: аліаси `t-sql`, `pl/sql`.
  - `Java`: аліас `java ee`.
- Наслідок: всі вакансії, які явно вимагали веб-фреймворк `ASP.NET Core`, отримали зв'язок з загальною платформою `.NET`.

### Можливість виправлення без виклику LLM
- Виклики сторонніх LLM-провайдерів не потрібні, оскільки первинні витяги зберігаються без змін:
  - `rss_records.extracted_data` містить структуру `{ role, domain, skills: { required: [...], optional: [...] } }`, де скіли зафіксовані як рядки (`"ASP.NET Core"`, `".NET"` тощо).
- Механіка локального розклеювання:
  1. Видалення записів аліасів (`asp.net`, `aspnetcore` тощо) з `node_aliases`, що посилаються на `.NET`.
  2. Створення нової ноди `ASP.NET Core` в `nodes` та прив'язка відповідних аліасів до неї.
  3. Прогін існуючого коду `VacancyLoaderService.resolveSkillLinks` / `VacancyRepository.replaceSkills` локальним скриптом по збережених записах `rss_records.extracted_data`.

---

## 5. Архітектурні опції моделі даних таксономії

Нижче наведено основні варіанти трансформації моделі таксономії для мінімізації вартості майбутніх змін.

### Опція 1: М'який мердж та індирекція канонічності (Canonical Redirects)
- **Концепція**: Нода ніколи не видаляється фізично. До таблиці `nodes` додається self-reference колонка:
  ```sql
  ALTER TABLE nodes ADD COLUMN merged_into_id uuid REFERENCES nodes(id);
  ```
- **Механіка операції**:
  - Злиття ноди $A$ в ноду $B$:
    ```sql
    UPDATE nodes SET merged_into_id = :b_id, status = 'HIDDEN' WHERE id = :a_id;
    ```
  - Зв'язки у `vacancy_nodes`, `candidate_nodes`, підписках залишаються прив'язаними до `a_id`.
  - В'юшка `position_nodes` та запити скорингу транслюють зв'язок на льоту:
    ```sql
    SELECT vn.vacancy_id, COALESCE(n.merged_into_id, n.id) AS node_id ...
    FROM vacancy_nodes vn JOIN nodes n ON n.id = vn.node_id
    ```
- **Трейдофи**:
  - *Плюси*: Зміна таксономії стає оновленням одного рядка; ролбек тривіальний (`SET merged_into_id = NULL`); зв'язки в зовнішніх таблицях не руйнуються; зберігається первинна точність згадки.
  - *Мінуси*: Додатковий джойн/резолвінг у в'юшках; ланцюжки редиректів ($A \to B \to C$) вимагають або циклічного резолвінгу, або сплющення при записі.

---

### Опція 2: Граф імплікацій (MET-27 / Directed DAG)
- **Концепція**: Відмова від злиття понять, які перебувають у відношенні підпорядкування або категорійності (subsumption). Ноди `ASP.NET Core` та `.NET` існують незалежно.
- **Модель зв'язків**:
  ```sql
  CREATE TABLE node_edges (
    from_node_id uuid NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
    to_node_id   uuid NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
    relation     text NOT NULL, -- 'IMPLIES', 'SUBSTITUTE'
    PRIMARY KEY (from_node_id, to_node_id, relation)
  );
  ```
- **Механіка скорингу**:
  - Асиметричний кредит: навичка розгортається вгору тільки для кандидата (якщо кандидат має `ASP.NET Core`, йому зараховується `.NET`, але не навпаки).
  - Дані вакансій залишаються максимально гранулярними.
- **Трейдофи**:
  - *Плюси*: Повна відповідність структурі технологій без втрати ентропії; вирішення проблеми з бібліотеками/мовами (`SQLAlchemy` $\to$ `Python`).
  - *Мінуси*: Потребує модифікації CTE у `score.sql.ts` для підрахунку транзитивного замикання графа; ризики ускладнення логіки з глибиною графа та циклами.

---

### Опція 3: Трирівнева модель (Mention $\to$ Concept $\to$ Display Group)
- **Концепція**: Повне розмежування того, що зустрілося в тексті, від концепту графа та фільтрів інтерфейсу.
  1. `vacancy_mentions`: збереження точного нормалізованого тексту з оголошення (`"asp.net core"`).
  2. `concepts`: семантичні сутності.
  3. `concept_mappings`: відображення згадок на концепти з можливістю версіонування.
- **Трейдофи**:
  - *Плюси*: Повна незалежність пайплайну збору від класифікації; можливість перераховувати всю таксономію як проекцію без оновлення фактів оголошення.
  - *Мінуси*: Найбільша вартість первинної міграції; значна зміна структури бази даних.

---

## 6. Джерела для розширення таксономії у незнайомих доменах

1. **Відкриті датасети зі зв'язками та синонімами**:
   - **Stack Overflow Tag Synonyms**: відкриті дампи або запити через Stack Exchange API, які містять готові карти синонімів та ієрархій тегів, сформовані спільнотою розробників.
   - **GitHub Linguist & Tech Stacks**: відкриті репозиторії класифікації мов, фреймворків і розширень.
   - **ESCO (European Skills, Competences, Qualifications and Occupations) / Lightcast Open Skills**: стандартизовані відкриті онтології навичок ринку праці.
2. **Внутрішні дані корпусу MetaHunt**:
   - Метрики асоціації у коокурентній матриці: аналіз несиметричних умовних ймовірностей $P(B|A)$ та NPMI через наявний інструментарій в `apps/lab` для виявлення зв'язків між навичками на основі накопичених вакансій.

---

## 7. Відкриті питання для наступного етапу

1. **Горизонт змін**:
   - Чи обмежуватись на першому етапі точковим розклеюванням помилкових аліасів (локальний скрипт по `extracted_data`), чи паралельно змінювати контракт таблиці `nodes` (впровадження `merged_into_id`).
2. **UX-поведінка пошуку та фільтрів**:
   - Як саме система має реагувати на пошук загальної категорії (`.NET`): показувати тільки вакансії з прямим входженням платформи чи включати специфічні фреймворки (`ASP.NET Core`).
3. **Обробка `subscriptions.params`**:
   - Чи переводити збережені фільтри користувачів з сирих UUID на стійкі слоги (`slug`), щоб уникнути потреби ручного лагодження підписок при змінах таксономії.
