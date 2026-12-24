<h1> Synth Nova Chronicles </h1>
<p>This project is part of a portfolio of content that will build out my Synth Nova Chronicles series.
The Dissent button takes you to the Madlib game. 
The page will eventually be a part of a full website that presents Synth Nova Chronicles and it's many elements</p>
<ul>
  <li> Character Knowledge <li>
  <li> Games</li>
  <li> AI prescence</li>
  <li> Character Skin Development</li>
  <li> And much more........</li>
</ul>

## Development

Install dependencies with Bun and start the Vite development server:

```sh
bun install
bun run dev
```

Build the existing HTML pages for production, or preview that build locally:

```sh
bun run build
bun run preview
```

Vite builds `index.html`, `dissent.html`, `domination.html`, `elite.html`, and
`unity.html` into `dist/`. Its base path is configured for the project site at
`/greeting-card-generator/`.

## GitHub Pages deployment

The repository's live Pages deployment settings are not changed by this setup.
For a GitHub Actions deployment, configure Pages to use **GitHub Actions** as
its build and deployment source. Update or add the deployment workflow to set
up Bun, install dependencies from `bun.lock` (for example, with
`bun install --frozen-lockfile`), run `bun run build`, and upload `dist/` as
the Pages artifact before deploying it. No separate base-path adjustment is
needed; Vite already builds the site for `/greeting-card-generator/`.
