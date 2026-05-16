# UniLibrary Admin System

UniLibrary is a browser-based library management demo with two entry points:

- `src/admin.html` for admin login, dashboards, attendance, books, users, admin approvals, and settings.
- `src/kiosk.html` for library entry and exit attendance recording.

## Project Layout

```text
library6/
  index.html                  App launcher
  package.json                Local development scripts
  README.md                   Project overview
  archive/                    Generated exports and old distributable files
  docs/                       Project notes and maintenance guides
  src/
    admin.html                Admin application page
    kiosk.html                Entry kiosk page
    assets/styles/main.css    Shared application styles
    data/library-data.json    Seed/demo data
    modules/                  JavaScript modules by responsibility
```

## Run Locally

Because the app uses JavaScript modules and fetches JSON data, run it through a local server instead of opening the HTML directly.

```bash
npm run dev
```

Then open:

- `http://localhost:4173/` for the launcher
- `http://localhost:4173/src/admin.html` for the admin system
- `http://localhost:4173/src/kiosk.html` for the kiosk

## Demo Login

- Super admin: `superadmin` / `superadmin123`
- Admin: `admin` / `admin123`

## Maintenance Notes

- Put source code in `src/`.
- Put generated zip files, exports, and backups in `archive/`.
- Keep feature-specific logic in `src/modules/`.
- Keep seed data in `src/data/library-data.json`.
- Add documentation in `docs/` when behavior or workflows become larger.
