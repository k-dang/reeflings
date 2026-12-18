# Reeflings

Reeflings is a free browser game for all ages. Raise a school of fish, restore the corals of Pearl Lagoon, and guide jellyfish through Moonlit Grotto.

[Play Reeflings](https://reeflings.dangkevin12.workers.dev/)

**Pearl Lagoon**

![Fish swimming above two restored corals and a hermit crab in Pearl Lagoon](docs/pearl-lagoon.png)

**Moonlit Grotto**

![A glowing Lanternfish, Moonwings and a turtle among moon pearls in Moonlit Grotto](docs/moonlit-grotto.png)

## Art direction

Keep the center of the lagoon open for play. Frame it with coral and kelp, with softer edges and cooler colors on distant arches. Light enters from the upper left. Use fine warm outlines, distinct silhouettes and expressive eyes for the fish. Keep the face steady as the tail undulates. Reserve the strongest glints for pickups.

The interface uses dark teal enamel, gold trim, warm serif lettering and painted icons. Keep controls at the edges so swimmers remain visible. Check both wide and portrait crops when changing the reef.

## Saved games

Progress is saved in your browser. To move it to another browser or domain, export a backup under **Settings → Manage save** and import it there.

## Local development

Install dependencies and start the development server with [Bun](https://bun.sh/).

```sh
bun install
bun run dev
```

Press **F** outside a challenge to toggle the performance meter during development.

Run `bun run build` to type-check the project and generate the static site in `dist`. The game loads WebP assets from `public`. Keep the full-resolution PNG originals in `art` out of the deployed build.

## Deployment

Cloudflare Workers serves the contents of `dist` as static assets. Workers Builds is configured to run `bun run build` and then `bun run cf deploy dist` on pushes to `main`. The Worker name comes from the package name.

After a push, check the [Reeflings commit history](https://github.com/k-dang/reeflings/commits/main/) for the Cloudflare build check. To verify the deployment from the CLI, run `bun run cf builds list --worker b0d612059cc442248c223c69c864ad8a` and look for a successful build matching `git rev-parse HEAD`.

If no build appears, verify that the Cloudflare Workers and Pages GitHub App has access to `k-dang/reeflings` in [GitHub settings](https://github.com/settings/installations).

For a local check, run `bun run build` and `bun run cf deploy dist --dry-run`. To publish manually from an authorized Cloudflare account, run `bun run deploy`.
