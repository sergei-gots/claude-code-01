Now we want to implement the authentication page for the frontend.

The backend authentication API is already implemented.
We already have:

- JWT authentication;
- Auth module;
- User entity;
- CQRS architecture;
- protected API endpoints.

Now we need to implement the frontend authentication flow.

First, install and configure `shadcn/ui` for the UI components.

Then create a login page using the project design conventions.
Additionally, we will organize the frontend using Feature-Sliced Design (FSD).
Please follow this architecture and document the conventions in CLAUDE.md.

The login page should:

- contain email and password fields;
- validate user input on the client side;
- submit credentials to the backend login endpoint;
- handle authentication errors gracefully;
- store the received JWT access token appropriately;
- redirect the user after successful login.

Keep the implementation simple and follow Next.js best practices.
Reuse shadcn/ui components whenever appropriate.

If there are multiple reasonable approaches for storing the JWT token
(for example localStorage, cookies, or another mechanism),
stop after implementing the login page and explain the available options
before choosing one.

## Reasons

Почему именно так?

Потому что сейчас наступает один из самых важных архитектурных моментов во frontend.

После получения JWT возникает вопрос:

Где хранить токен?

Вариантов несколько:

localStorage — просто, часто используется в учебных проектах.
httpOnly Cookie — более безопасно, но требует немного другой архитектуры.
Memory (React state) — тоже встречается, но имеет свои особенности.

Если Claude самостоятельно выберет один из вариантов, он может уйти в сторону от курса. Лучше, чтобы он сначала остановился и объяснил возможные подходы. Тогда ты сможешь сравнить это с тем, что покажет преподаватель, и принять осознанное решение. Мне кажется, для такого учебного проекта это самый удачный момент не торопиться с реализацией именно этого аспекта.
