# Подключение облачной БД Supabase и почтового восстановления пароля

Сейчас «АпиКонтракт» работает из коробки на встроенной браузерной базе данных **IndexedDB** (`apicontract_db_v1`). Чтобы данные сохранялись между разными устройствами, а восстановление пароля отправляло настоящие письма на email, подключите бесплатный проект Supabase за 5 шагов:

1. Зарегистрируйтесь на https://supabase.com и создайте новый проект (Free tier).
2. В меню **SQL Editor** откройте и выполните целиком файл [`supabase/schema.sql`](./supabase/schema.sql). Это создаст таблицы, триггер проверки подтверждённой земли (`check_apiary_field_verified`), политики RLS и приватный бакет `land-documents`.
3. В разделе **Authentication → URL Configuration** добавьте адрес сайта в **Site URL** и **Redirect URLs**:
   - `https://danmurs.github.io/apicontract/`
   - `http://localhost:8090/` (для локальной разработки)
4. В разделе **Project Settings → API** скопируйте **Project URL** и **anon public key** и вставьте их в [`js/config.js`](./js/config.js):
   ```js
   export const SUPABASE_CONFIG = {
     url: 'https://YOUR-PROJECT.supabase.co',
     anonKey: 'eyJhbGciOi...',
   };
   ```
5. Сделайте `git push` в ветку `main` — через 1–2 минуты сайт на GitHub Pages автоматически переключится в облачный режим Supabase.

## Назначение модератора ЕГРН

После регистрации аккаунта модератора выполните в **SQL Editor**:

```sql
update public.profiles
set role = 'moderator'
where email = 'moderator@example.com';
```

## Примечание по SMTP

Supabase отправляет письма восстановления пароля и подтверждения почты автоматически. Для больших объёмов рассылок в разделе **Authentication → Emails → SMTP Settings** можно подключить собственный SMTP-сервер (например, Resend, Yandex SMTP или Mail.ru).
