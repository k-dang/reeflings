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

Choose **Play** for a new lagoon or **Continue** to resume. You start with two young Darters and no pearls. Feed the one with an amber bar first. Keep both well fed and collect their first two pearls to afford a third Darter.

Under **Settings → Manage save**, export a JSON backup before changing browsers or moving to a new domain. Importing a backup or starting a new game asks for confirmation before replacing local progress.

In development, press **F** outside a challenge to hide or show the performance meter. It reports frames per second and the average time between frames over the last sample of about one second. For 60 FPS, aim for 16.7 ms per frame.

## Controls

Tab moves between menus and actions. During a challenge, use the letter badges on kelp and smiling jellyfish. Avoid jellyfish marked ×.

Press Escape to close a menu or open the pause screen. Music starts after your first interaction. Pause to change music, sound effects and reduced motion. Reduced motion defaults to the device preference and still allows fish and challenge targets to swim.

Tap the water near a fish to drop a free pellet. Meals restore fullness and growth. Young fish mature after five ordinary meals. While well fed, young fish produce a pearl worth 10 every nine seconds and adults produce one worth 20 every six seconds. Hunger pauses that clock. Tap pearls to collect them. The aquarium holds 24 loose pearls. At capacity, fish wait for space and you can still feed them.

Tap a fish portrait at the top to buy it for the displayed price. Affordable fish light up. Your school holds 16 fish, plus two reserved spots for the grotto unlocks. Open **School** or hover over a portrait to see each species’ bonus.

| Fish     | Cost | Trait                                                     |
| -------- | ---- | --------------------------------------------------------- |
| Darter   | 20   | Notices food from twice as far away before getting hungry |
| Rosetail | 30   | Grows twice as fast                                       |
| Veiltail | 50   | Produces gold pearls even when young                      |
| Puffer   | 60   | Produces two pearls at once and prefers food close by     |

Two pellets can sink at once. An eaten pellet adds one point to the scent bar. A pellet that reaches the sand adds three. Scent drains by one point every five seconds of play. The bar turns red at five points and triggers a raid at eight.

### Alien raids

The gold ring marks the largest vulnerable fish. Tap the alien or press **A** to fire. The laser recharges in a quarter second. Its coloured ring lights up when ready. The pink bar shows health and the gold timer shows time to impact.

- **Hunter** chases a fish. Hit the side facing the fish to push the alien away and buy time. The arrow keys fire a shot that pushes in the chosen direction.
- **Armoured** joins after the first coral. Its dashed rim turns gold before the shield closes. A blocked shot does no damage and takes 0.65 seconds to recharge.
- **Spitter** joins after the second coral. Tap its fireballs or press **S** to intercept them before they reach a fish. The laser shares its cooldown between targets.

Raids rotate through the unlocked aliens. Each bite or fireball hit takes one fish. Damage to the alien carries over. The last fish in your school and your last Lanternfish and Moonwing are safe. When only protected fish remain, the alien prowls until you defeat it.

| Habitat | Alien health | Seconds per bite |
| --- | ---: | ---: |
| Starting lagoon | 9 | 6 |
| One coral | 14 | 5.5 |
| Two corals | 20 | 5 |
| Restored lagoon | 26 | 5 |
| Moonlit Grotto | 32 | 4.5 |

Fireballs take 1.8 seconds to reach a fish in the lagoon and 1.62 seconds in the grotto. The turtle adds 1.5 seconds to each bite or fireball. Continuing a saved raid preserves the alien type, remaining health and fish losses, and restarts the attack timer.

You start with a free Basic laser. Tap the laser beside the fish portraits to buy the next permanent upgrade. The shop shows **MAX** once you have the Plasma laser. You can upgrade even when the lagoon is full.

| Laser | Upgrade cost | Damage per shot |
| --- | ---: | ---: |
| Basic | Free | 1 |
| Focused | 150 | 2 |
| Pulse | 400 | 3 |
| Plasma | 800 | 4 |

Tap the coral at the top to open Reef and plant three corals for 300, 1,200 and 4,000 pearls. Each planting starts a kelp wave. Tap all the green tangles before any reach the sand. Retry a missed wave for free. After the last planting, keep playing in the restored lagoon.

Reef also offers rich food for 150 pearls to double growth and a net for 400 to collect pearls after three seconds. Settings offers three reef lighting options. Escape closes a menu or toggles pause.

The first planting unlocks companions. Select one in Reef. The hermit crab adds 5 to each pearl's value. The turtle gives you 1.5 extra seconds per target during challenges.

## Hunger

Each pellet restores 22.5 seconds of fullness, up to 75 seconds. Fish with at least 60 seconds left ignore food. Below 60 they take nearby pellets. At 37.5 seconds an amber bar appears and they chase food across the lagoon. In the last 15 seconds the bar turns red and they swim faster for food. Tap near the bar to give them the best chance of catching a pellet. Hunger pauses during the chase.

When the bar empties, the fish starves and leaves the school. Protected fish survive, lose up to 0.15 growth and stay hungry until fed. Hunger, scent and pearl production pause in menus, during challenges and raids, and while the game is hidden or closed.

## Moonlit Grotto

After restoring all three corals, tap the top button to visit the grotto. The school travels with you. Use Reef to return to the lagoon.

Keep the new Lanternfish well fed to maintain its glow. Growth expands the glow. In the grotto, the Lanternfish and adults inside its glow produce blue moon pearls worth 30. Collect 15, 30 and 50 moon pearls for the three tides. Tap the top button to start each tide. Guide every blue jellyfish before it surfaces and leave the red ones alone.

The first tide unlocks the Moonwing. Mature Moonwings in the glow produce pearls worth 40 that count twice. The second tide awards 1,000 pearls. After the third, mature Moonwings produce double moon pearls anywhere in the grotto.

The browser saves both habitats' progress, your school, companion, balance, loose pearls, upgrades and lighting locally. Reloading during a wave gives you a free retry.

## Art direction

![Original visual target](docs/concept.png)

Keep the center of the lagoon open for play. Frame it with coral and kelp, with softer edges and cooler colors on distant arches. Light enters from the upper left. Use fine warm outlines, distinct silhouettes and expressive eyes for the fish. Keep the face steady as the tail undulates. Reserve the strongest glints for pickups.

The interface uses dark teal enamel, gold trim, warm serif lettering and painted icons. Keep controls at the edges so swimmers remain visible. Check both wide and portrait crops when changing the reef.
