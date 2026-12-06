# Практична робота № 8. Моделювання зв'язків між сутностями та керування міграціями

**Виконав:** Бартко Богдан Романович  
**Курс:** 4  
**Група:** КН 43  
**Дисципліна:** WEB-розробка  
**Рік:** 2026

## Мета роботи

- Опанувати моделювання зв'язків `One-to-Many` / `Many-to-One` та `Many-to-Many` в ORM TypeORM.
- Налаштувати каскадні операції збереження і видалення через `cascade` та `onDelete`.
- Підключити TypeORM CLI і `DataSource` для версіонування схеми PostgreSQL міграціями.
- Згенерувати, застосувати, відкотити і повторно застосувати міграції.
- Побудувати вибірку з фільтрацією за зв'язаною таблицею через `QueryBuilder`.
- Зберегти зв'язки базової сутності з довідником і характеристиками.

## Варіант

Варіант 1 - електроніка та гаджети. Базовою сутністю є `GadgetEntity`, яка описує товар інтернет-магазину техніки.

| Сутність | Роль у варіанті | Реалізований зв'язок |
|---|---|---|
| `GadgetEntity` | гаджет, базова сутність | `ManyToOne` до бренду, `ManyToMany` з характеристиками |
| `BrandEntity` | виробник або бренд | `OneToMany` до гаджетів |
| `FeatureEntity` | особливість або характеристика | зворотний `ManyToMany` до гаджетів |

Зв'язок `OneToOne` з `WarrantyEntity` належить до третього рівня завдання. У цій роботі реалізовано перший і другий рівні, що відповідає критерію «Добре».

## Середовище

| Компонент | Версія |
|---|---|
| ОС | Windows 10 Pro 22H2 (19045) |
| Node.js | 22.23.4 |
| npm | 12.2.3 |
| NestJS | 12.0.1 |
| TypeORM | 1.1.4 |
| `@nestjs/typeorm` | 12.0.3 |
| Драйвер `pg` | 8.23.1 |
| PostgreSQL | 16.16 (`postgres:16-alpine` у Docker) |
| Docker Engine | 29.10.1 |
| Visual Studio Code | 1.149.0 |
| REST Client | 0.25.1 |

Контейнер PostgreSQL опубліковано на порту `5434`, застосунок працює на `3001`. Порти `5432` і `3000` уже зайняті попередніми локальними процесами, тому використано вільні.

## Структура проєкту

```text
lab8-nest/
├── docker-compose.yml
├── requests.http
├── screenshots/
├── src/
│   ├── brands/
│   │   ├── dto/create-brand.dto.ts
│   │   ├── entities/brand.entity.ts
│   │   ├── brands.controller.ts
│   │   ├── brands.module.ts
│   │   └── brands.service.ts
│   ├── features/
│   │   ├── dto/create-feature.dto.ts
│   │   ├── entities/feature.entity.ts
│   │   ├── features.controller.ts
│   │   ├── features.module.ts
│   │   └── features.service.ts
│   ├── gadgets/
│   │   ├── dto/
│   │   ├── entities/gadget.entity.ts
│   │   ├── gadgets.controller.ts
│   │   ├── gadgets.module.ts
│   │   ├── gadgets.service.ts
│   │   └── gadgets.service.spec.ts
│   ├── database/
│   │   ├── data-source.ts
│   │   └── migrations/
│   │       ├── 1796570197937-InitialRelations.ts
│   │       └── 1796570350744-AddFeaturesManyToMany.ts
│   ├── app.module.ts
│   └── main.ts
├── test/gadgets.e2e-spec.ts
├── .env.example
└── package.json
```

## Схема даних

```mermaid
erDiagram
    BRANDS ||--o{ GADGETS : "1:M"
    GADGETS }o--o{ FEATURES : "M:N"

    BRANDS {
        uuid id PK
        varchar name UK
        varchar country
    }
    GADGETS {
        uuid id PK
        varchar title
        numeric price
        integer warrantyMonths
        uuid brand_id FK
    }
    FEATURES {
        uuid id PK
        varchar name UK
    }
    GADGET_FEATURES {
        uuid gadget_id FK
        uuid feature_id FK
    }
```

Проміжна таблиця `gadget_features` має складений первинний ключ `(gadget_id, feature_id)`, тому один гаджет не може двічі отримати ту саму характеристику.

## Хід виконання

### Рівень 1. Data Source, міграції та зв'язок 1:M

#### 1.1. TypeORM CLI і `data-source.ts`

Створено окремий файл `src/database/data-source.ts`. Він читає параметри підключення з `.env`, підключає скомпільовані сутності та міграції, а `synchronize` вимкнено:

```ts
import 'dotenv/config';
import { DataSource } from 'typeorm';

export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5434),
  username: process.env.DB_USER ?? 'nest_user',
  password: process.env.DB_PASSWORD ?? 'nest_password',
  database: process.env.DB_NAME ?? 'store_db_lab8',
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/database/migrations/*.js'],
  synchronize: false,
});
```

У `package.json` додано команди для роботи з міграціями:

```json
"typeorm": "typeorm -d dist/database/data-source.js",
"migration:generate": "npm run build && npm run typeorm -- migration:generate",
"migration:run": "npm run build && npm run typeorm -- migration:run",
"migration:revert": "npm run build && npm run typeorm -- migration:revert",
"migration:show": "npm run build && npm run typeorm -- migration:show"
```

У `AppModule` також вимкнено автоматичну синхронізацію:

```ts
TypeOrmModule.forRoot({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5434),
  username: process.env.DB_USER ?? 'nest_user',
  password: process.env.DB_PASSWORD ?? 'nest_password',
  database: process.env.DB_NAME ?? 'store_db_lab8',
  autoLoadEntities: true,
  synchronize: false,
});
```

Після цього схема змінюється тільки файлами міграцій.

#### 1.2. Зв'язок `BrandEntity` - `GadgetEntity`

Бренд має багато гаджетів, а кожен гаджет належить одному бренду. На боці гаджета використано `@ManyToOne()` і `@JoinColumn({ name: 'brand_id' })`, на боці бренду - `@OneToMany()`:

```ts
@ManyToOne(() => BrandEntity, (brand) => brand.gadgets, {
  nullable: true,
  onDelete: 'SET NULL',
})
@JoinColumn({ name: 'brand_id' })
brand: BrandEntity | null;
```

```ts
@OneToMany(() => GadgetEntity, (gadget) => gadget.brand)
gadgets: GadgetEntity[];
```

Обрано `onDelete: 'SET NULL'`, а не `CASCADE`: видалення бренду не повинно знищувати товари, лише прибирає прив'язку до виробника.

Початкову міграцію створено й застосовано командами:

```bash
npm run migration:generate -- src/database/migrations/InitialRelations
npm run migration:run
```

У ній створено таблиці `brands` і `gadgets`, зовнішній ключ `gadgets.brand_id` та індекси, потрібні PostgreSQL.

#### 1.3. Отримання гаджета з брендом

Метод `findOne` завантажує базову сутність разом зі зв'язаними даними:

```ts
const gadget = await this.gadgetRepo.findOne({
  where: { id },
  relations: { brand: true, features: true },
});
```

Ендпоінт `GET /gadgets/:id` повертає вкладений об'єкт `brand` і масив `features`. Відповідь перевірено в браузері:

![GET /gadgets/:id із вкладеними зв'язками](screenshots/07-gadget-detail.png)

*Рисунок 1 - `GET /gadgets/:id`: у відповіді є `brand` з полями бренду та `features` з характеристиками, а `deletedAt` дорівнює `null`.*

### Рівень 2. Many-to-Many, відкат міграції та QueryBuilder

#### 2.1. Зв'язок M:N і каскадне збереження

У `GadgetEntity` додано зв'язок з характеристиками та окрему проміжну таблицю:

```ts
@ManyToMany(() => FeatureEntity, (feature) => feature.gadgets, {
  cascade: true,
})
@JoinTable({
  name: 'gadget_features',
  joinColumn: { name: 'gadget_id', referencedColumnName: 'id' },
  inverseJoinColumn: { name: 'feature_id', referencedColumnName: 'id' },
})
features: FeatureEntity[];
```

`cascade: true` дозволяє зберегти нові характеристики разом із гаджетом. Перед збереженням сервіс шукає вже наявні назви, щоб не створити дублікати:

```ts
async resolveByNames(names: string[]): Promise<FeatureEntity[]> {
  const uniqueNames = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  const existing = await this.featureRepo.findBy({ name: In(uniqueNames) });
  const existingByName = new Map(existing.map((feature) => [feature.name, feature]));

  return uniqueNames.map(
    (name) => existingByName.get(name) ?? this.featureRepo.create({ name }),
  );
}
```

При створенні гаджета сервіс приймає `brandId` і масив назв `features`, перевіряє існування бренду та передає знайдені сутності в `create()`.

#### 2.2. Життєвий цикл міграцій

Після додавання `FeatureEntity` згенеровано другу міграцію:

```bash
npm run migration:generate -- src/database/migrations/AddFeaturesManyToMany
npm run migration:run
```

У ній створено таблиці `features` і `gadget_features`, два зовнішніх ключі з `ON DELETE CASCADE` та індекси для обох колонок.

Відкат останньої міграції виконується командою:

```bash
npm run migration:revert
```

Після відкату таблиці `features` і `gadget_features` зникають, а таблиця `migrations` більше не містить другого запису. Стан перевірено через `\dt` у `psql`:

![Відкат міграції](screenshots/01-migration-revert.png)

*Рисунок 2 - `npm run migration:show`, `npm run migration:revert` і список таблиць: друга міграція скасована, таблиці M:N видалені.*

Повторне застосування повертає обидві міграції:

![Повторний запуск міграцій](screenshots/02-migration-rerun.png)

*Рисунок 3 - `npm run migration:run` після відкату та `\dt`: таблиці `features` і `gadget_features` створено знову.*

Схема в PostgreSQL після повторного запуску:

![Схема PostgreSQL](screenshots/03-db-schema.png)

*Рисунок 4 - `\d gadgets`, `\d gadget_features` і вміст таблиці `migrations`: зовнішні ключі, індекси та складений первинний ключ проміжної таблиці.*

#### 2.3. Фільтрація через `QueryBuilder`

Ендпоінт `GET /gadgets?feature=5G` приймає назву або UUID характеристики. Для такого запиту використовується `createQueryBuilder` з `innerJoinAndSelect` і параметризованим `andWhere`:

```ts
const qb = this.gadgetRepo
  .createQueryBuilder('gadget')
  .innerJoinAndSelect('gadget.features', 'feature')
  .leftJoinAndSelect('gadget.brand', 'brand')
  .where('gadget.deletedAt IS NULL')
  .andWhere(
    '(LOWER(feature.name) = LOWER(:feature) OR feature.id::text = :feature)',
    { feature },
  );

const [data, total] = await qb
  .orderBy(`gadget.${sortBy}`, order)
  .skip((page - 1) * limit)
  .take(limit)
  .getManyAndCount();
```

Назва характеристики не вставляється в SQL напряму, а передається як параметр `:feature`. Поле сортування обмежене білим списком у `PaginationQueryDto`.

![QueryBuilder у сервісі](screenshots/05-querybuilder.png)

*Рисунок 5 - фрагмент `GadgetsService.findByFeature`: `innerJoinAndSelect`, параметризована умова та пагінація.*

Відповідь на фільтр у браузері:

![Фільтрація за характеристикою 5G](screenshots/08-filter-browser.png)

*Рисунок 6 - `GET /gadgets?feature=5G&limit=100`: повертаються лише гаджети з характеристикою `5G`, у кожного є бренд і масив характеристик.*

Колекція запитів для REST Client міститься у `requests.http`:

![Запити для REST Client](screenshots/06-requests-http.png)

*Рисунок 7 - `requests.http` зі створенням бренду, характеристики, гаджета, перевіркою зв'язків, фільтрацією, оновленням і видаленням.*

#### 2.4. Каскади та цілісність даних

- `cascade: true` на M:N зберігає нові характеристики під час збереження гаджета.
- `onDelete: 'SET NULL'` на 1:M зберігає товар після видалення бренду.
- `ON DELETE CASCADE` на проміжній таблиці прибирає зв'язки після видалення гаджета або характеристики.
- Складений первинний ключ `(gadget_id, feature_id)` не допускає повторного зв'язування.
- DTO перевіряють UUID бренду, довжину назв, ціну, кількість характеристик і формат параметрів запиту.

## Результати тестування

| № | Сценарій | Очікуваний результат | Фактичний результат |
|---|---|---|---|
| 1 | Створення гаджета з `brandId` і новими `features` | 201, бренд і характеристики у відповіді | 201, характеристики збережено каскадом |
| 2 | `GET /gadgets/:id` | вкладені `brand` і `features` | 200, обидва зв'язки завантажено |
| 3 | `GET /gadgets?feature=5G` | лише гаджети з `5G` | 200, 4 записи, у кожного є `5G` |
| 4 | `GET /gadgets?feature=<uuid>` | фільтр за ідентифікатором | 200, 3 записи з `OLED 120Hz` |
| 5 | `GET /gadgets?page=1&limit=3` | 3 записи, `total: 7` | 200, `totalPages: 3` |
| 6 | Пошук і сортування | 2 ноутбуки за зростанням ціни | 200, ціни впорядковано |
| 7 | `DELETE /brands/:id` | бренд зникає, `brand` у товарі стає `null` | 204, товар залишився |
| 8 | М'яке видалення та відновлення | `total` 7 -> 6 -> 7 | 204 і 200, зв'язки збережено |
| 9 | Невідомий `brandId` | 404 | 404, бренд не знайдено |
| 10 | `GET /gadgets?limit=abc` | 400 | 400, помилка валідації |
| 11 | Неіснуючий UUID гаджета | 404 | 404 |

## Збірка та тести

```bash
npm run build
npm test
npm run test:e2e
```

![Збірка та тести](screenshots/09-build-tests.png)

*Рисунок 8 - `npm run build` без помилок, 5 модульних тестів і 11 e2e-тестів пройдено, консоль без помилок.*

E2E-тести працюють із реальною PostgreSQL, очищають таблиці перед кожним сценарієм і перевіряють створення зв'язків, фільтрацію, пагінацію, каскади, м'яке видалення та валідацію.

## Інструкція запуску

1. Запустити PostgreSQL:

```bash
docker compose -p lab8-nest up -d
docker compose -p lab8-nest ps
```

2. Встановити залежності:

```bash
npm install
```

3. Скопіювати `.env.example` у `.env` і за потреби змінити параметри підключення.

4. Застосувати міграції:

```bash
npm run migration:run
```

5. Запустити застосунок:

```bash
npm run start:dev
```

Сервер працює на `http://localhost:3001`. Приклади запитів є у `requests.http`.

6. Перевірити збірку та тести:

```bash
npm run build
npm test
npm run test:e2e
```

## API

| Метод | Шлях | Призначення |
|---|---|---|
| `POST` | `/brands` | створити бренд |
| `GET` | `/brands` | список брендів |
| `GET` | `/brands/:id` | бренд разом з гаджетами |
| `DELETE` | `/brands/:id` | видалити бренд, у товарів `brand_id` стане `NULL` |
| `POST` | `/features` | створити характеристику |
| `GET` | `/features` | список характеристик |
| `GET` | `/features/:id` | характеристика разом з гаджетами |
| `POST` | `/gadgets` | створити гаджет із брендом і характеристиками |
| `GET` | `/gadgets` | пагінація, пошук, сортування, фільтр `feature` |
| `GET` | `/gadgets/:id` | гаджет із вкладеними зв'язками |
| `PATCH` | `/gadgets/:id` | оновити гаджет, бренд і набір характеристик |
| `DELETE` | `/gadgets/:id` | м'яке видалення |
| `PATCH` | `/gadgets/:id/restore` | відновити гаджет |

## Висновки

Моделювання зв'язків у TypeORM дає змогу описати предметну область декларативно: `@ManyToOne` і `@OneToMany` формують зв'язок товару з брендом, а `@ManyToMany` з `@JoinTable` створює окрему таблицю для характеристик. Параметр `cascade: true` зручний для збереження нових характеристик, але потребує контролю дублікатів, тому перед збереженням виконується пошук за назвою.

Міграції замінюють `synchronize: true` і дають контрольовану історію змін схеми. Відкат другої міграції видаляє об'єкти M:N, а повторний запуск відновлює їх без ручного втручання. `QueryBuilder` дозволяє об'єднати зв'язані таблиці, застосувати параметризований фільтр і зберегти пагінацію. Зовнішні ключі з `SET NULL` і `CASCADE` утримують дані узгодженими при видаленні бренду, гаджета або характеристики.
