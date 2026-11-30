# Kerem Çalışkan — Portfolio, Web Tools & Kanban Todo

Personal portfolio, project showcase, local-first Kanban Todo board, and unified navigation hub hosted on GitHub Pages.

**Live Site:** [https://keremcaliskann.github.io/](https://keremcaliskann.github.io/)

## Ecosystem Links

| Module | URL | Repository |
| :--- | :--- | :--- |
| Portfolio Home | [keremcaliskann.github.io](https://keremcaliskann.github.io/) | `keremcaliskann/keremcaliskann.github.io` |
| Kanban Todo Board | [keremcaliskann.github.io/todo/](https://keremcaliskann.github.io/todo/) | `keremcaliskann/keremcaliskann.github.io` |
| Web Tools Hub (5 Apps) | [keremcaliskann.github.io/tools/](https://keremcaliskann.github.io/tools/) | [`keremcaliskann/tools`](https://github.com/keremcaliskann/tools) |
| 3D WebGL Arcade (20 Games) | [keremcaliskann.github.io/games/](https://keremcaliskann.github.io/games/) | [`keremcaliskann/games`](https://github.com/keremcaliskann/games) |
| Online Resume / CV | [keremcaliskann.github.io/cv.html](https://keremcaliskann.github.io/cv.html) | `keremcaliskann/keremcaliskann.github.io` |

## Architecture & Engineering Highlights

- **Multi-Page Vite + Handlebars Build:** Clean shared layout partials (`partials/head.html`, `navbar.html`, `footer.html`, `loader.html`) compiled into static multi-page bundles.
- **Unified Design System & Cross-App Theme Sync:** Consistent Slate + Indigo + Emerald palette with dark/light mode persisted in `localStorage` (`workshop_theme`), automatically synchronized across the main site, `/todo/`, and `/tools/`.
- **Local-First Kanban Todo (`/todo/`):**
  - Pure, side-effect-free domain logic (`src/todo-core.js`) separated from DOM/Pointer Events UI (`src/todo-ui.js`) for unit testability.
  - 3-column Trello-style drag-and-drop (`Todo`, `In Progress`, `Completed`) using Pointer Events with floating ghost preview, live drop placeholder, and touch support.
  - Zero-backend persistence via `localStorage` (`todo_app_save_v2` with automatic v1 migration), portable `.json` export/import (`Ctrl+S`), drag-and-drop file upload, and overwrite/merge conflict resolution.
- **Automated Quality & CI/CD:** Unit tests run via Node's built-in test runner (`npm test`) and automated builds deploy to GitHub Pages via `.github/workflows/deploy.yml`.

## Project Structure

```text
keremcaliskann.github.io/
├── .github/workflows/deploy.yml   # Automated test, build & Pages deployment
├── partials/                      # Shared Handlebars head, navbar, footer, loader
├── public/                        # Static assets, PDF CVs, PWA files for /todo/
├── src/
│   ├── style.css                  # Shared Slate/Indigo/Emerald design tokens & layout
│   ├── theme.js                   # Universal dark/light theme & active nav controller
│   ├── main.js                    # Dynamic Projects/Products API loader & detail zoom
│   ├── todo-core.js               # Pure Kanban domain logic & JSON schema helpers
│   ├── todo-ui.js                 # Kanban board DOM controller & Pointer Events DnD
│   └── todo.css                   # Kanban board styling
├── tests/
│   └── todo-core.test.mjs         # Unit tests for Kanban core logic
├── todo/index.html                # /todo/ entry page
├── index.html                     # Portfolio home & ecosystem showcase
├── projects.html                  # Software & game projects
├── products.html                  # 3D design & product catalog
├── product-detail.html            # Product detail view
├── print.html                     # Custom 3D print service
└── cv.html                        # Printable web resume + PDF downloads
```

## Local Development

```bash
npm install
npm test
npm run dev
```

To create a production build:

```bash
npm run build
npm run preview
```

## License

MIT License — see [LICENSE](./LICENSE).
