# memap-frontend

User-facing single-page application for MeMap — roadmap creation, collaborative editing, learning, and assignment workflows.

## Overview

A React 19 + Vite SPA that serves as the primary interface for teachers and students. Authenticated via Keycloak (`@react-keycloak/web`). State managed with Redux Toolkit. Features a node-graph roadmap editor (ReactFlow/XYFlow), real-time collaborative rich-text editing (TipTap + Yjs + Hocuspocus), quizzes, assignment submission, and AI-powered roadmap generation.

## Tech Stack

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

```bash
cd memap-frontend
yarn dev          # dev server at http://localhost:5173
yarn build        # production build to dist/
yarn lint         # ESLint
yarn type-check   # tsc --noEmit
yarn test         # Vitest unit tests
```

Requires a running Keycloak instance and the backend services reachable via the API Gateway.

## Environment Variables

Configure in `.env` (not committed):

| Variable | Description |
|---|---|
| `VITE_KEYCLOAK_URL` | Keycloak server URL |
| `VITE_KEYCLOAK_REALM` | Keycloak realm name |
| `VITE_KEYCLOAK_CLIENT_ID` | Keycloak client ID for the frontend |
| `VITE_API_GATEWAY_URL` | API Gateway base URL (e.g. `http://localhost:8090`) |
| `VITE_HOCUSPOCUS_URL` | Hocuspocus WebSocket URL (e.g. `ws://localhost:1234`) |
| `VITE_NOTIFICATION_SSE_URL` | Notification service SSE endpoint |
