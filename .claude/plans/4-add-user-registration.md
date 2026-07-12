# Регистрация пользователя — реализованный план

## Бэкенд
1. Проверить существующий `apps/api/src/auth` — эндпоинт `POST /auth/register` уже был реализован
   ранее (`AuthController`, `AuthService.register`, `RegisterDto`) в рамках CQRS-архитектуры.
2. Убедиться, что уникальность email проверяется в `CreateUserHandler`
   (`apps/api/src/users/commands/handlers/create-user.handler.ts`) через `UsersRepository.findByEmail`
   и `ConflictException`.
3. Убедиться, что пароль хэшируется через `bcrypt` в `AuthService.register` перед сохранением.
4. Убедиться, что ответ `/auth/register` возвращает тот же формат `{ accessToken, user }`, что и
   `/auth/login` (общий приватный метод `buildAuthResponse`).

## Фронтенд
5. Создать `features/auth/model/register-schema.ts` (zod: name, email, password ≥ 8 символов,
   confirmPassword с `.refine()` на совпадение паролей).
6. Создать `features/auth/api/register.ts` (`postJson('/auth/register', ...)`, отбрасывает
   `confirmPassword` перед отправкой — DTO бэкенда его не принимает).
7. Создать `features/auth/ui/register-form.tsx` по образцу `login-form.tsx` (те же
   `Label`/`Input`/`Button`, `react-hook-form` + `zodResolver`, сохранение токена через
   `entities/session`, редирект на `/` после успеха).
8. Экспортировать `RegisterForm` из `features/auth/index.ts`.
9. Создать страницу `app/register/page.tsx` (тот же `Card`-layout, что и `app/login/page.tsx`) со
   ссылкой «Already have an account? Sign in» на `/login`.
10. Добавить на `app/login/page.tsx` ссылку «Don't have an account? Register» на `/register`.

## Документация
11. Обновить `README.md`: добавить ссылку на страницу регистрации, убрать пункт «Регистрация на
    фронтенде» из раздела «Дальнейшие шаги» (уже реализовано).
12. Обновить `CLAUDE.md`: описать реализацию `/auth/register` (bcrypt, CQRS, проверка уникальности) и
    добавить в раздел Frontend architecture описание `register-form.tsx` / кросс-ссылок между
    страницами логина и регистрации.

## Проверка
13. `npm run lint` и `npm run build` для `@expense-tracker/web` и `@expense-tracker/api` — оба
    проходят без ошибок.
