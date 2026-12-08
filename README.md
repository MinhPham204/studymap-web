# StudyMap Frontend

StudyMap's React single-page application for teachers and students: roadmap editing/viewing, collaboration, learning activities, AI generation, notifications, account and billing screens.

Current manifests use React 19, Vite 7, TypeScript 5.8, Redux Toolkit 2, React Router 7, XYFlow 12, TipTap 3, Y.js 13, Hocuspocus provider 3, MUI 7, and Tailwind CSS 4. This README was checked against workspace source on 2026-10-22.

## Local setup

The npm lockfile's Vite requires Node `^20.19.0 || >=22.12.0`. From this repository directory:

<<<<<<< HEAD
| Technology | Version | Purpose |
|---|---|---|
| React | 19.x | UI framework |
| Vite | 7.x | Build tool and dev server |
| TypeScript | 5.8 | Language |
| Redux Toolkit | 2.x | Global state management |
| React Router | 7.x | Client-side routing |
| @xyflow/react | 12.x | Node-graph roadmap editor (nodes, edges, drag-and-drop) |
| TipTap | 3.x | Rich-text collaborative editor (ProseMirror-based) |
| Yjs | 13.x | CRDT for real-time collaboration |
| @hocuspocus/provider | 3.x | WebSocket sync to hocuspocus-server |
| @react-keycloak/web | 3.x | Keycloak OIDC authentication |
| react-hook-form + yup | 7.x / 1.x | Form state and validation |
| MUI | 7.x | Component library (icons, inputs) |
| Tailwind CSS | 4.x | Utility-first styling |
| Axios | 1.x | HTTP client for API calls |
| Framer Motion | 12.x | Animations |
| Vitest | 1.x | Unit testing |

## Port & Routes

- Dev server: `:5173`

| Route | Feature |
|---|---|
| `/auth/...` | Login, registration, invitation acceptance |
| `/roadmap/...` | Roadmap list, editor, viewer |
| `/learning/...` | Quiz taking, assignment submission |
| `/assignment/...` | Assignment management |

## Key Features

- **Roadmap editor**: XYFlow-based canvas for creating and arranging nodes and edges. Teachers drag, connect, and configure nodes representing learning topics.
- **Real-time collaboration**: TipTap editor synced via Yjs CRDT over a WebSocket connection to hocuspocus-server. Multiple users can edit node content simultaneously; presence awareness via WebRTC signalling (offer/answer/ICE through hocuspocus stateless messages).
- **AI roadmap generation**: Submits generation jobs to roadmap-ai-service and streams progress updates via SSE.
- **Roadmap viewer**: Read-only flow diagram view for learners with node progress tracking.
- **Auth feature** (`src/features/auth/`): Keycloak login/logout, registration flow, invitation token acceptance (password and OAuth2 paths), and profile management.
- **Roadmap feature** (`src/features/roadmap/`): CRUD, category management, access permission sharing, notes, reactions, resource links, Excel import, image update.
- **Learning feature** (`src/features/learning/`): Student-side quiz attempts with auto-grading feedback, assignment submission with file uploads.
- **Assignment feature** (`src/features/assignment/`): Teacher-side assignment creation and student submission review/grading.
- **Rich text**: TipTap with extensions for code blocks (lowlight syntax highlighting), images, links, YouTube embeds, task lists, tables, blockquotes, highlight, and text alignment.
- **File handling**: mammoth for DOCX-to-HTML conversion, html-to-image for roadmap export, xlsx for spreadsheet import.
- **Notifications**: SSE subscription to notification-service for real-time in-app alerts.

## Running Locally

Frontend thống nhất dùng **npm 10.9.2**, khai báo tại `packageManager` trong `package.json`. Chỉ duy trì `package-lock.json`; không tạo lại `yarn.lock` hoặc cài dependency bằng Yarn. CI cũng dùng npm 10.9.2 và `npm ci`.

Node phải đáp ứng dependency Vite/jsdom đã khóa: Node 20.19+ trong dòng 20, Node 22.12+ trong dòng 22 hoặc Node 24+. Máy thiết lập hiện dùng Node 22.16.0 và npm 10.9.2. `packageManager` ghi phiên bản được chọn, không tự cài hay cưỡng chế phiên bản npm trên máy.

```bash
cd memap-frontend
npm ci                     # cài đúng dependency trong package-lock.json
npm run dev                # dev server tại http://localhost:5173
npm run build              # production build vào dist/
npm run lint               # ESLint
npm run type-check         # kiểm tra app rồi Vite config
npm run type-check:node    # kiểm tra config riêng nếu app đang lỗi baseline
npm test -- --run          # Vitest chạy một lần
```

Trên PowerShell có thể dùng `npm.cmd` thay `npm` nếu execution policy chặn `npm.ps1`. Khi chủ động thêm/cập nhật dependency, dùng `npm install <package>` và review cả `package.json`/`package-lock.json`; không xóa lockfile để xử lý lỗi cài đặt. `npm ci` thay thế `node_modules`, nên dừng dev server trước khi chạy.

Requires a running Keycloak instance and the backend services reachable via the API Gateway.
=======
```powershell
npm install
npm run dev -- --port 5173 --strictPort
```

Open [localhost:5173](http://localhost:5173). Keeping the port fixed matches StudyMap's local Keycloak redirect/origin registration. Root StudyMap Compose starts the backend/infrastructure, not this frontend; follow the [StudyMap setup guide](https://github.com/MinhPham204/studymap-platform#readme).
>>>>>>> origin/main

Create/review `.env.local`:

```dotenv
VITE_MEMAP_BACKEND_API=http://localhost:8090
VITE_MEMAP_HOCUSPOCUS_WS_URL=ws://localhost:1234
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=tech_map
VITE_KEYCLOAK_CLIENT_ID=memap-frontend
```

These are browser-visible settings. Use public/host-reachable URLs, not Docker service names. Restart Vite after changes; production Vite values are embedded at build time. Environment files exist in the repository, so do not assume every `.env` is ignored.

| Source | Configuration |
| --- | --- |
| [api-config.ts](src/constants/api-config.ts) | `VITE_MEMAP_BACKEND_API` is the Gateway root; HTTP timeout is 15 seconds |
| [keycloak.ts](src/service/keycloak.ts) | Requires all three `VITE_KEYCLOAK_*` values; missing settings throw |
| [HocusProvider.tsx](src/features/roadmap/context/HocusProvider.tsx) | `VITE_MEMAP_HOCUSPOCUS_WS_URL`, fallback `ws://127.0.0.1:1234` |
| [webrtc.service.ts](src/service/webrtc.service.ts) | Optional TURN settings: `VITE_MEMAP_TURN_SERVER_URL`, `VITE_MEMAP_TURN_SERVER_USERNAME`, `VITE_MEMAP_TURN_SERVER_CREDENTIAL` |

`VITE_API_GATEWAY_URL`, `VITE_HOCUSPOCUS_URL`, and `VITE_NOTIFICATION_SSE_URL` are not the active settings used by these integrations. Notification SSE derives its URL from the Gateway base. The separate `VITE_MEMAP_SOCKET_URL` constant is not the Hocuspocus provider's configuration.

## Authentication

[keycloak-provider.tsx](src/lib/keycloak-provider.tsx) implements the active custom React context around `keycloak-js`, with PKCE S256, token refresh, and iframe checks disabled. The installed `@react-keycloak/web` package does not describe the active provider.

[ProtectedRoute.tsx](src/routes/ProtectedRoute.tsx) redirects unauthenticated users to Keycloak and checks required realm roles. Teacher/student screens use their respective roles; an ADMIN-only account is not automatically admitted to every teacher/student screen.

[axios-instance.ts](src/service/axios-instance.ts) refreshes tokens, sends `Authorization: Bearer ...`, unwraps HTTP responses to `response.data`, and retries a 401 after refreshing once. Profile state is maintained separately in Redux/localStorage; tokens are managed through the Keycloak instance. Return URLs use sessionStorage.

Login identities and application profiles are separate backend records. The local imported accounts are `teacher.dev`, `student.dev`, and `admin.dev` with password `DevPassword123!`; use the corresponding role/account for each UI, with backend demo profiles prepared as described in StudyMap.

## Browser routes

These are frontend routes, not Gateway API prefixes. The authoritative list is [AppRoute.tsx](src/routes/AppRoute.tsx).

| Route | Purpose |
| --- | --- |
| `/`, `/about`, `/community`, `/community/:id` | Landing, information, community roadmap browsing |
| `/dashboard` | Teacher/student workspace |
| `/roadmap/:id` | Roadmap viewer |
| `/roadmap/edt/:id` | Teacher roadmap editor (`edt` is the current spelling) |
| `/roadmap/ai-prev/:id` | AI roadmap preview |
| `/roadmap/generate` | Generation form |
| `/roadmap/generation/:jobId`, `/roadmap/generation/history` | Progress and job history |
| `/roadmap/:roadmapId/glossary` | Roadmap glossary |
| `/assignments/student`, `/assignments/teacher` | Role-specific assignment workspaces |
| `/roadmap/:roadmapId/assignments/:assignmentId/submit` | Student submission |
| `/roadmap/:roadmapId/assignments/:assignmentId/submissions` | Teacher review |
| `/quizzes/:quizId/questions`, `/quizzes/:quizId/analytics` | Teacher quiz management |
| `/quizzes/:quizId/attempt`, `/quizzes/:quizId/results/:resultId` | Quiz attempt/result |
| `/flashcards/teacher`, `/flashcards/student`, `/flashcards/study/:sessionId` | Flashcard management/study |
| `/account/:section`, `/account/storage`, `/account/subscription`, `/account/ai-generations` | Account screens; some sections require TEACHER |
| `/billing`, `/billing/success`, `/billing/cancel` | Teacher billing screens |
| `/invite` | Invitation acceptance |
| `/guide`, `/forbidden` | Editor guide/access-denied screen |

Unknown paths redirect to `/`. There is no generic `/auth/...` or `/learning/...` browser-route tree in the current router. A route's presence does not prove anonymous backend access; for example, Gateway currently still authenticates Roadmap's public API routes.

## Feature and backend integration notes

- XYFlow renders the roadmap graph; TipTap, Y.js, and Hocuspocus provide collaborative content/document editing. Presence and WebRTC signaling are separate from durable CRDT synchronization; TURN configuration may be needed for calls.
- Service clients under `src/service/` call Gateway's `/profile`, `/roadmap`, `/ai`, `/notification`, `/payment`, and `/storage` prefixes. Learning/quiz/flashcard APIs are hosted in Roadmap.
- AI generation submits **POST `/ai/ai`** with `scope: ROADMAP`, `mode: GENERATE`, and generation `options`. It follows `/ai/jobs/{jobId}` and `/ai/jobs/{jobId}/stream`; generation is not submitted to the old `/ai/api/roadmap/generate` URL.
- [notification-sse.service.ts](src/service/notification-sse.service.ts) connects to `/notification/api/v1/notifications/stream?token=...`, handles named notification events, and reconnects with backoff. Persisted notification history is retrieved separately through REST.
- DOCX conversion uses Mammoth, spreadsheet helpers use XLSX, and image export uses html-to-image. TipTap features depend on the extensions configured in the editor; there is no declared TipTap table-extension dependency in the current manifest.
- [payment.service.ts](src/service/payment.service.ts) lists plans through `/payment/api/v1/subscriptions/plans`. Its subscribe/change methods currently send `planId`, whereas Payment expects `planType`; its `/current/plan-limits` endpoint is also absent from current Payment source. Payment subscription mutations return `FEATURE_PENDING`, so billing screens do not imply a completed checkout/provisioning integration.
- API payload shapes must be checked per backend: many services use `result`, but Payment uses `data`. Axios only unwraps the HTTP response body, not a unified application payload field.

## Scripts and validation

```powershell
npm run type-check
npm run lint
npm run test -- --run
npm run build
npm run preview
```

`build` runs Vite and outputs `dist/`; type-checking is a separate script. `test` defaults to Vitest watch behavior unless `--run` is passed. `test:ui` invokes Vitest UI, but `@vitest/ui` is not declared in this package manifest.

`test:e2e` and `test:e2e:login` invoke TypeScript browser scripts using `tsx`. Those scripts import Playwright, but `tsx`/`playwright` are not declared in the current manifest. They require additional tooling and real backend/auth setup; the login script currently expects the deployed Keycloak hostname rather than the local realm. Do not treat them as ready-to-run isolated tests.

Serve `dist/` with SPA history fallback for browser routes. Development port 5173 and preview serving are distinct; changing the browser origin also requires matching Keycloak/CORS settings.

## Source map

```text
src/routes/          # Browser routes and guards
src/pages/           # Pages and workspaces
src/features/        # Auth, roadmap, learning, assignment features
src/service/         # HTTP, Keycloak, SSE, WebRTC clients
src/store/           # Redux state
src/components/      # Shared UI and auth bootstrap
src/lib/             # Keycloak context
tests/e2e/           # Browser scripts requiring external setup
```

## StudyMap automation

[notify-studymap.yml](.github/workflows/notify-studymap.yml) sends `memap-frontend-main-updated` after `main` pushes or manual runs when `STUDYMAP_DISPATCH_TOKEN` is present. Missing credentials warn and skip sending.

StudyMap's published updater records the latest frontend `main` commit on its default branch, with scheduled checks every 15 minutes and manual runs. [Frontend main](https://github.com/MinhPham204/studymap-web/tree/main) opens the branch directly; submodule entries open recorded commits.
