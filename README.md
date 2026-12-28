# StudyMate Hub

[![CI](https://github.com/kaluarachchiteshan-prog/StudyMate-Note-Sharing-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/kaluarachchiteshan-prog/StudyMate-Note-Sharing-platform/actions/workflows/ci.yml)

StudyMate Hub is a full-stack course-note sharing platform built on the MERN stack. Students share notes and files, form study groups with discussions and shared tasks, and post public requests for the notes they need.

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express 5, TypeScript, Zod, pino |
| Database | MongoDB with Mongoose |
| Tooling | npm workspaces, ESLint, Node test runner, Supertest, Docker, GitHub Actions |

## Features

- **Accounts**: sign up, sign in, sign out. Passwords are hashed with scrypt; sessions use HTTP-only cookies stored in MongoDB with automatic expiry.
- **Study notes**: create, read, update, and delete notes, with search, subject filters built from the stored notes, sorting, and pagination. Only the author can edit or delete a note.
- **File uploads**: PDF, Word, and text files up to 10 MB. The server checks file signatures, records who uploaded each file, refuses to attach another user's upload, and deletes files that no note uses any more.
- **Study groups**: create and join groups with a member limit, post discussion messages, and track shared tasks with due dates. Group content is visible to members only.
- **Note requests**: a public board where signed-in users request notes and mark their own requests fulfilled.

## Repository structure

```text
.
├── client/                  React single-page app (Vite)
│   └── src/
│       ├── components/      Shared UI pieces (alerts, form fields)
│       ├── features/        Feature modules: auth, notes, studyGroups, noteRequests
│       ├── hooks/           Reusable hooks (debounce, dialog behaviour)
│       └── lib/             API client, types, formatting helpers
├── server/                  Express REST API
│   ├── src/
│   │   ├── config/          Validated environment configuration
│   │   ├── db/              MongoDB connection
│   │   ├── lib/             Errors, logger, validation helpers
│   │   ├── middleware/      Error handling, rate limiting
│   │   ├── auth/            Users, sessions, password hashing
│   │   ├── notes/           Notes model, routes, validation, migration
│   │   ├── uploads/         File upload storage and ownership
│   │   ├── studyGroups/     Groups, messages, tasks
│   │   └── noteRequests/    Public note request board
│   └── test/                API integration tests (real MongoDB)
├── .github/                 CI workflow, Dependabot, issue and PR templates
├── Dockerfile               Multi-stage production image
└── docker-compose.yml       MongoDB + app for local production runs
```

## Getting started

### Requirements

- Node.js 20.19+ (22 LTS recommended, see `.nvmrc`)
- MongoDB 7+ running locally, or Docker

### Run in development

```powershell
npm install
Copy-Item server\.env.example server\.env
npm run dev
```

Open <http://127.0.0.1:5173>. The API runs on <http://127.0.0.1:5000>, and Vite proxies `/api` requests to it.

If MongoDB is not running as a service, start it in a separate terminal from the repository root:

```powershell
New-Item -ItemType Directory -Force .data\mongodb
mongod --dbpath .data\mongodb --bind_ip 127.0.0.1
```

On first start against an empty database, four sample notes are inserted. Set `SEED_DEMO_DATA=false` in `server/.env` to start with an empty library.

### Run with Docker

```powershell
docker compose up --build
```

Open <http://localhost:5000>. MongoDB data and uploaded files are kept in named Docker volumes.

### Production build

```powershell
npm run build
$env:NODE_ENV = "production"; npm start
```

The compiled API serves the built React app from `client/dist`. Behind HTTPS, keep the default `COOKIE_SECURE=true`; behind a reverse proxy, set `TRUST_PROXY=true`.

## Configuration

All server settings are read from environment variables (or `server/.env`) and validated at startup. See [`server/.env.example`](server/.env.example) for the full list.

| Variable | Default | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/studymate` | Database connection string |
| `HOST` / `PORT` | `127.0.0.1` / `5000` | Listen address |
| `CLIENT_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed CORS origins |
| `SEED_DEMO_DATA` | `true` | Insert sample notes into an empty database |
| `UPLOAD_DIR` | `server/.data/uploads` | Uploaded file storage |
| `COOKIE_SECURE` | `true` in production | Send the session cookie over HTTPS only |
| `TRUST_PROXY` | `false` | Trust `X-Forwarded-*` headers from one proxy |
| `LOG_LEVEL` | `info` | pino log level |

## Scripts

Run from the repository root.

| Command | Description |
| --- | --- |
| `npm run dev` | Start API and web app with hot reload |
| `npm run build` | Compile the API and build the web app |
| `npm start` | Run the compiled API (serves the web app in production) |
| `npm run lint` | ESLint for client and server |
| `npm run typecheck` | TypeScript checks for both workspaces |
| `npm test` | Validation unit tests |
| `npm run test:integration` | API tests against MongoDB (`MONGODB_URI_TEST`, default local) |
| `npm run check` | Lint, typecheck, and unit tests |

Integration tests create and drop a temporary database on each run, so they never touch your development data.

## API reference

All responses are JSON. Successful responses use `{ "data": ... }`; errors use `{ "error": "message", "details"?: { field: [messages] } }`.

### Auth

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | — | Create an account and sign in |
| POST | `/api/auth/login` | — | Sign in |
| POST | `/api/auth/logout` | — | Sign out |
| GET | `/api/auth/me` | — | Current user, or `null` |

### Notes and uploads

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/notes?search=&subject=&sortBy=&page=&limit=` | — | List notes with `meta: { page, limit, total, hasMore }` |
| GET | `/api/notes/subjects` | — | Subjects with note counts |
| GET | `/api/notes/:id` | — | Read a note |
| POST | `/api/notes` | ✔ | Create a note |
| PUT | `/api/notes/:id` | Author | Update a note |
| DELETE | `/api/notes/:id` | Author | Delete a note and its unused upload |
| POST | `/api/notes/:id/download` | ✔ | Count a download |
| POST | `/api/uploads` | ✔ | Upload a file (`application/octet-stream`, `X-File-Name` header) |
| GET | `/api/uploads/:fileName` | ✔ | Download an uploaded file |

### Study groups

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/study-groups` | — | Browse groups |
| POST | `/api/study-groups` | ✔ | Create a group |
| GET | `/api/study-groups/:id` | Member | Group details and roster |
| POST | `/api/study-groups/:id/join` | ✔ | Join a group |
| DELETE | `/api/study-groups/:id/membership` | ✔ | Leave a group |
| GET / POST | `/api/study-groups/:id/messages` | Member | Read or post discussion messages |
| GET / POST | `/api/study-groups/:id/tasks` | Member | List or create tasks |
| PATCH | `/api/study-groups/:id/tasks/:taskId` | Member | Mark a task complete or open |

### Note requests

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/note-requests?status=open\|fulfilled` | — | Browse requests |
| POST | `/api/note-requests` | ✔ | Post a request |
| PATCH | `/api/note-requests/:id/status` | Requester | Mark fulfilled |

### Health

`GET /api/health` returns `200` when the database is connected and `503` otherwise.

## Database design

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    USER ||--o{ NOTE : shares
    USER ||--o{ UPLOAD : owns
    NOTE }o--o| UPLOAD : attaches
    USER ||--o{ STUDY_GROUP : creates
    STUDY_GROUP ||--o{ STUDY_GROUP_MESSAGE : contains
    STUDY_GROUP ||--o{ STUDY_GROUP_TASK : tracks
    USER ||--o{ NOTE_REQUEST : posts

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
    }
    SESSION {
        ObjectId _id PK
        string tokenHash UK
        ObjectId userId FK
        date expiresAt
    }
    NOTE {
        ObjectId _id PK
        string title
        string subject
        string courseCode
        string[] tags
        string fileUrl
        string authorId FK
        number downloadsCount
    }
    UPLOAD {
        ObjectId _id PK
        string storedName UK
        string ownerId FK
        string fileType
        number sizeBytes
    }
    STUDY_GROUP {
        ObjectId _id PK
        string name
        string courseCode
        string[] memberIds
        number maxMembers
    }
    STUDY_GROUP_MESSAGE {
        ObjectId _id PK
        ObjectId groupId FK
        string authorId
        string body
    }
    STUDY_GROUP_TASK {
        ObjectId _id PK
        ObjectId groupId FK
        string title
        date dueDate
        bool isComplete
    }
    NOTE_REQUEST {
        ObjectId _id PK
        string title
        string courseCode
        string requesterId FK
        string status
    }
```

Sessions expire through a MongoDB TTL index. Indexes cover newest-first listing, subject filtering, author lookups, group activity, and request status.

## Security

- Strict Zod validation on every write; unknown fields are rejected.
- scrypt password hashing with constant-time comparison, and equal timing for unknown accounts.
- HTTP-only, `SameSite=Lax` session cookies; only a SHA-256 hash of each session token is stored.
- Rate limits on all API routes, with stricter limits on sign-in and uploads.
- Helmet security headers, including a Content Security Policy.
- Regex input is escaped before searching; upload names are sanitised and file contents checked against their extension.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch, commit, and pull request workflow.
