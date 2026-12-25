# Rendering decisions

Muhammad Huzaifa, FA23-BCS-113. Variant: 3 mod 4 = **3** (clinic slot / appointment / "slot already taken").

| Page | Strategy | Reason |
| --- | --- | --- |
| `/` | **SSG** (`dynamic = "force-static"`) | The text and the department board are the same for everyone and only change when I change the code. Building it once gives the fastest first page, and it still opens when the API is down. |
| `/resources` | **SSR**, not cached (`dynamic = "force-dynamic"`, `cache: "no-store"`) | The result depends on `q` and `page` in the URL, and students compare open slots here. An old "Open" label would send them to a slot that is already gone. |
| `/resources/[id]` | **ISR** (`revalidate = 60`, `generateStaticParams`) | Doctor, room and time rarely change, so a cached page is right. Only availability changes, so the page is rebuilt at most once a minute, and `revalidatePath` rebuilds it straight after a booking made in this app. If it is still out of date, the API answers 409. |
| `/dashboard` | **SSR shell + Client Component** (TanStack Query) | The server checks the session and the role. The list and the form need browser state: loading, error, optimistic update and rollback. The data is private, so it must not be in a shared cache. |
| `/staff` | **SSR**, not cached | Private data that must be current. The role is checked again on the server before any data is read, and the access token never reaches the browser's JavaScript. |
| `/login` | **SSG page + Client Component** form | The page is the same for everyone. Only the form needs the browser, for `signIn` and its error message. |
| `/forbidden`, 404 | **SSG** | Fixed text with no data. |

## How to check it

`npm run build` marks `/` with `○` (static), `/resources/[id]` with `●` and revalidate `1m`, and `/resources`, `/dashboard` and `/staff` with `ƒ` (dynamic). The response headers agree:

| Page | `Cache-Control` from `npm start` |
| --- | --- |
| `/` | `s-maxage=31536000` |
| `/resources` | `private, no-cache, no-store, max-age=0, must-revalidate` |
| `/resources/3` | `s-maxage=60, stale-while-revalidate=31535940` |

## Other choices

- **Server Components by default.** Only components that need state, events or the session use `"use client"`. The navigation links read the session in the browser. Reading it in the shared layout would make every page dynamic, and `/` could not be SSG any more.
- **The browser never calls the booking API directly.** It calls Route Handlers of this app, which add the access token on the server. The token stays in the encrypted, HTTP-only NextAuth cookie.
- **Next.js 15, not 16.** Version 16 renames `middleware.ts` to `proxy.ts`, and the paper asks for middleware. The middleware uses the Node.js runtime because pino needs it.
- **Taken slots can still be selected in the form.** The list in the browser can be out of date, so the API decides. This also makes the 409 message easy to see.
