# Reeflings

Reeflings is a free browser game for all ages. Raise a school of fish, restore the corals of Pearl Lagoon, and guide jellyfish through Moonlit Grotto.

[Play Reeflings](https://reeflings.dangkevin12.workers.dev/)

Run `bun install` and `bun run dev` to play locally. Run `bun run build` to type-check and create a static site in `dist`.

The browser loads WebP assets from `public`. Keep the full-resolution PNG originals in `art` outside the deployed build.

## Deployment

Cloudflare Workers serves the contents of `dist` as static assets. Workers Builds is configured to run `bun run build` and then `bun run cf deploy dist` on pushes to `main`. The Worker name comes from the package name.

After a push, check the [Reeflings commit history](https://github.com/k-dang/reeflings/commits/main/) for the Cloudflare build check. To verify the deployment from the CLI, run `bun run cf builds list --worker b0d612059cc442248c223c69c864ad8a` and look for a successful build matching `git rev-parse HEAD`.

If no build appears, verify that the Cloudflare Workers and Pages GitHub App has access to `k-dang/reeflings` in [GitHub settings](https://github.com/settings/installations).

For a local check, run `bun run build` and `bun run cf deploy dist --dry-run`. To publish manually from an authorized Cloudflare account, run `bun run deploy`.

## Playing

Choose **Play** for a new lagoon or **Continue** to resume. Under **Settings → Manage save**, export a JSON backup before changing browsers or moving to a new domain. Importing a backup or starting a new game asks for confirmation before replacing local progress.

In development, press **F** outside a challenge to hide or show the performance meter. It reports frames per second and the average time between frames over the last sample of about one second. For 60 FPS, aim for 16.7 ms per frame.

## Controls

Tab moves between menus and actions. During a challenge, use the letter badges on kelp and smiling jellyfish. Avoid jellyfish marked ×.

Press Escape to close a menu or open the pause screen. Music starts after your first interaction. Pause to change music, sound effects and reduced motion. Reduced motion defaults to the device preference and still allows fish and challenge targets to swim.

Tap open water to feed a nearby fish. Fish grow with each meal and take three seconds to digest it. Each meal produces a pearl worth 10, or 20 for a mature fish. Mature fish are full grown and drop gold pearls. Tap pearls to collect them. The aquarium holds 24 loose pearls, including those from pending meals. The Fish menu lets you build a school of 16, plus two reserved spots for the grotto unlocks. Each fish has one trait, shown under its name:

| Fish     | Cost | Trait                                                     |
| -------- | ---- | --------------------------------------------------------- |
| Darter   | 20   | Digests in 1.5 seconds, so it is ready to eat again sooner |
| Rosetail | 30   | Grows twice as fast                                       |
| Veiltail | 50   | Drops gold pearls from its first meal                     |
| Puffer   | 60   | Drops two pearls per meal but swims slowly                |

Open Reef to plant three corals for 100, 200 and 300 pearls. Each planting starts a kelp wave. Tap all the green tangles before any reach the sand. Retry a missed wave for free. After the last planting, keep playing in the restored lagoon.

Reef also offers rich food for 40 pearls to double growth, a net for 80 to collect pearls after three seconds, and three lighting settings. Escape closes a menu or toggles pause.

The first planting unlocks companions. Select one in Reef. The hermit crab adds 5 to each pearl's value. The turtle gives you 1.5 extra seconds per target during challenges.

## Moonlit Grotto

After restoring all three corals, tap the top button to visit the grotto. The school travels with you. Use Reef to return to the lagoon.

Feed the new lanternfish to expand its glow. In the grotto, it and any mature fish feeding inside the glow produce blue moon pearls worth 30. Collect 6, 10 and 14 moon pearls for the three tides. Tap the top button to start each tide. Guide every blue jellyfish before it surfaces and leave the red ones alone.

The first tide unlocks the Moonwing. Mature Moonwings feeding in the glow produce pearls worth 40 that count twice. The second tide awards 200 pearls. After the third, mature Moonwings produce double moon pearls anywhere in the grotto.

The browser saves both habitats' progress, your school, companion, balance, loose pearls, upgrades and lighting locally. Reloading during a wave gives you a free retry.

## Art direction

![Original visual target](docs/concept.png)

Keep the center of the lagoon open for play. Frame it with coral and kelp, with softer edges and cooler colors on distant arches. Light enters from the upper left. Use fine warm outlines, distinct silhouettes and expressive eyes for the fish. Keep the face steady as the tail undulates. Reserve the strongest glints for pickups.

The interface uses dark teal enamel, gold trim, warm serif lettering and painted icons. Keep controls at the edges so swimmers remain visible. Check both wide and portrait crops when changing the reef.
