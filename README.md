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
Dissent now activates only the approved D-001: Hidden Sanctuary cipher. It is
classified as beginner location intelligence and uses the exact `⋊⊕⊣` glyph
sequence displayed for Rin in the [Ætherian Codexus](https://aetherian-codexus.netlify.app/).
The Codexus remains available in a separate tab while solving. The solution is
not shown in the interface until local validation succeeds.

The engine supports up to three unique cipher variants per mission. With only
D-001 approved, it reuses that variant without failing; distinct no-repeat
rotation applies when more variants are authored. No other production cipher
content has been enabled. Unity, Domination, and Elite still have no mission
templates.

Successful generation records cipher discovery. A correct, case-insensitive
translation records validation in the local journal and creates an archive
evidence checkpoint plus an associated future simulator-mission placeholder.
The Synth Nova Archives destination and simulator remain marked **pending
integration**; no destination URL, evidence collection, mission unlock, or
authorization is fabricated. The integration uses localStorage and is not
secure mission authorization. The async repository boundary is intended to
permit a future shared persistence adapter.

The engine stores the current transmission, bounded cipher history, journal
events, checkpoint status, and mission progression in localStorage. Form reset
clears only the current transmission. Supabase, authentication, and
authorization are not implemented.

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
