# Project Structure Guide

This project is organized as a small static web app. The goal is to keep source files, generated files, documentation, and runtime data separated.

## Folders

| Path | Purpose |
| --- | --- |
| `src/` | Active source files used by the app. |
| `src/modules/` | JavaScript modules grouped by responsibility. |
| `src/assets/styles/` | Shared CSS and future visual assets. |
| `src/data/` | Seed/demo JSON data loaded by the app. |
| `docs/` | Notes for maintainers, setup, architecture, and future decisions. |
| `archive/` | Old builds, zip files, and generated deliverables. |

## JavaScript Module Responsibilities

| File | Responsibility |
| --- | --- |
| `app.js` | Admin app controller, rendering, admin events, charts, and CRUD flows. |
| `kiosk.js` | Entry kiosk controller and attendance recording flow. |
| `auth.js` | Login, logout, session storage, roles, and permissions. |
| `storage.js` | Data loading, saving, reset, and future database adapter boundary. |
| `ui.js` | Shared DOM helpers, escaping, badges, modal helpers, and toast helpers. |
| `facial-recognition.js` | Camera handling and current face-match simulation boundary. |

## Naming Rules

- Use lowercase folder names.
- Use kebab-case for multiword files, such as `facial-recognition.js`.
- Keep generated files out of `src/`.
- Add new app pages under `src/`.
- Add reusable browser logic under `src/modules/`.
