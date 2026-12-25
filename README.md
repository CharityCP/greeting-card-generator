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
An authored mission must supply exactly three unique cipher variants with
mission IDs, encoded messages, expected translations, investigation pathways,
and evidence requirements. Dissent's cipher content is intentionally marked
awaiting authorship; Unity, Domination, and Elite have no mission templates yet.
No test cipher fixtures are included in production content.

The engine stores the current transmission, bounded recent cipher history,
cycle progress, and empty journal/evidence/checkpoint/progression collections
in localStorage. Form reset clears only the current transmission. The async
repository boundary is intended to permit a future shared persistence adapter.
Browser storage and translation checks are client-side and are not secure
mission authorization; Supabase, authentication, and authorization are not
implemented.

Run the automated engine tests with:

```sh
bun run test
```

## GitHub Pages deployment

The repository's live Pages deployment settings are not changed by this setup.
For a GitHub Actions deployment, configure Pages to use **GitHub Actions** as
its build and deployment source. Update or add the deployment workflow to set
up Bun, install dependencies from `bun.lock` (for example, with
`bun install --frozen-lockfile`), run `bun run build`, and upload `dist/` as
the Pages artifact before deploying it. No separate base-path adjustment is
needed; Vite already builds the site for `/greeting-card-generator/`.
