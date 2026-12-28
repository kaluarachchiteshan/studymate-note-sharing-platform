# Contributing

## Branches

`main` is always releasable and protected by CI. Do all work on a short-lived branch and merge it through a pull request.

| Prefix | Use for |
| --- | --- |
| `feat/` | New features |
| `fix/` | Bug fixes |
| `refactor/` | Code changes without behaviour changes |
| `docs/` | Documentation only |
| `chore/` | Tooling, dependencies, configuration |

Example: `feat/note-comments`.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat(notes): add comment threads to note details
fix(server): return 404 for deleted study groups
docs: describe the Docker setup
```

Scopes in use: `client`, `server`, `notes`, `auth`, `uploads`, `groups`, `requests`, `ci`.

## Before opening a pull request

```powershell
npm run check
npm run test:integration
npm run build
```

- Add or update tests for API changes in `server/test/`.
- Update `README.md` and `server/.env.example` when behaviour or configuration changes.
- Never commit `.env` files, uploaded files, or database dumps.

## Pull requests

1. Push your branch and open a pull request against `main`.
2. Fill in the pull request template.
3. Wait for CI to pass, then squash-merge and delete the branch.

## Releases

Tag releases from `main` with semantic versions (`v1.1.0`) and summarise the changes in the GitHub release notes.
