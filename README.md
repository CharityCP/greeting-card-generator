# Synth Nova Mission Transmission Terminal

The Synth Nova Chronicles terminal is a vanilla HTML, CSS, and JavaScript
project built with Vite and Bun. The homepage opens directly to the Dissent
Mad Lib. Unity, Domination, and Elite are shown as coming soon; their stories
and tools have not been implemented. The legacy `dissent.html` URL redirects
to the homepage.

## Development

Install dependencies with Bun and start the Vite development server:

```sh
bun install
bun run dev
```

Build the existing HTML entry points for production, or preview the build:

```sh
bun run build
bun run preview
```

The production build is written to `dist/`. Vite uses the project-site base
path `/greeting-card-generator/` for GitHub Pages.

## Mission and cipher engine

Mission templates are registered by faction in `scripts/missionRegistry.js`.
Dissent rotates among the three approved investigations: D-001: Hidden
Sanctuary, D-002: The Unknown Signal, and D-003: The Survival Directive. Each
investigation requires a successful cipher translation before its matching
Archive evidence reference can be submitted.

The production Archive base is
`https://synth-nova-archive.netlify.app`, with destinations at
`#d001-investigation`, `#d002-investigation`, and `#d003-investigation`.
Production evidence checkpoints are enabled for all three published exhibits.
For local development, `.env.local` may override `VITE_ARCHIVE_BASE_URL`; the
file is ignored by Git. Local D-002 and D-003 checkpoints require a localhost
Archive URL and their corresponding development options.

Cipher discovery, translations, evidence, and progress are stored
independently per investigation in localStorage. This client-side progress is
not secure mission authorization. Supabase, authentication, and authorization
are not implemented.

Run the automated engine tests with:

```sh
bun run test
```

## GitHub Pages deployment

`.github/workflows/deploy-pages.yml` builds with Bun and deploys `dist/` on
pushes to `main` or a manual workflow run. Vite's base path is
`/greeting-card-generator/`, matching the project Pages URL. Before the first
deployment, a repository administrator must set **Settings → Pages → Build
and deployment → Source** to **GitHub Actions**. This preparation does not
change live Pages settings, and the workflow has not been run.
