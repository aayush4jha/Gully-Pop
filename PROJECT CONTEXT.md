# GULLY POP · Project context

Read this first in any new session. Last updated: 5 Nov 2026. The full conversation is in `Chat History.md`.

## The brand
- **GULLY POP**: a street-culture, Gen Z makhana (fox nut) snack brand. Bold, playful, Hinglish, retro-gaming and streetwear look.
- **Lines:** master tagline **PHOOL ATTITUDE.** ("phool makhana" + "full attitude"), rally cry **POP KARO!**, sign-off **POP DIFFERENT.**
- **Range:** 01 Classic Salted (yellow), 02 Peri Peri (orange), 03 Cream & Onion (neon green), 04 Cheese Blast (purple), 05 Mint Masala (bottle green), plus 00 Raw Makhana (cream and forest green, premium and minimal).
- **The Gully Gang:** Makku the OG (Classic), Tadka the Rebel (Peri Peri), Chillu the Chill Gamer (Cream & Onion), Dhamaka the Hype Machine (Cheese Blast), Jugaad the Street-Smart Fixer (Mint Masala). They all share one vinyl-toy makhana body.
- **Instagram:** @gullypop.in, display name "GULLY POP | Makhana". The bio is set.
- **Profile photo:** `Instagram/Profile Picture - GULLY POP logo.png`. A mascot-only alternative is in `Mascot Logo/`.

## Rules from the client (always follow)
1. **No Darbhanga or Bihar** in images, posts, stories, reels, pack fronts or sides, or the website. That includes the Hindi spellings and "Mithila". The only exception is the back of the pack: "Manufactured & packaged at: [address], Darbhanga, Bihar". "Bihar" also stays in the website checkout's state dropdown, because customers there need it.
2. **No health claims** (healthy, guilt-free, high protein…), and no "India's favourite" or "No.1" claims, fake reviews or invented follower counts.
3. **Placeholders** stay in place for regulatory details until the real ones are supplied: FSSAI number, ingredients, nutrition, net weight, MRP, manufacturer address.
4. **Never commit or push to git.** The user does that.
5. **Instagram grid:** yellow and black posts alternate as a checkerboard. Don't reveal packs or flavour names before the week-2 flavour drops. The other four characters stay hidden until the "Meet the Gully Gang" reveal on Sat 7 Nov at 12 pm.

## Where things are

| What | Where | How to update |
|---|---|---|
| Brand book (16 chapters) | `src/` (`src/js/*.js` holds all drawings) | `node build.mjs` writes `GULLY POP Brand Book.html` and `dist/publish.html` |
| Online brand book | https://claude.ai/artifact/Cvu5j3JeDPNCLSQPt8uUzS (private) | Republish `dist/publish.html` to that link |
| All artwork as PNG (359 files) | `Images/` | `/usr/bin/python3 export_images.py` (Playwright is installed for the system Python, not conda) |
| Mascot-only logo | `Mascot Logo/` | — |
| Instagram files | `Instagram/` (grid-day posts, profile photo) | — |
| Posting calendar | `Instagram Launch Plan.md` | Edit directly |
| Online store | `website/` | See below |

### The store (`website/`)
- **Run:** `npm run dev` inside `website/`, then open http://localhost:3000. The admin page is at `/admin`.
- **Admin sign-in:** email and password, never stored in code. The first owner is created on `/admin` with the one-time setup code the server prints in its log while no admin exists. Fallbacks: `npm run admin:create` and `npm run admin:reset-password`. Passwords and sessions are managed in the dashboard's Account tab.
- **Database:** SQLite at `data/gullypop.db`. Backups are taken daily into `data/backups/`, or on demand with `npm run backup`.
- **Encryption:** customer details are encrypted with `DATA_KEY` from `website/.env`. **Back that key up somewhere safe.** Without it, the data and every backup are unreadable. The server refuses to start with a missing or wrong key.
- **Store data:** products, prices, stock, coupons and settings are edited in the dashboard. `data/products.json` and `data/config.json` are now only first-run seeds; `npm run catalog:import` re-applies `products.json`. Prices and weights are still **samples**.
- **Live mode:** `NODE_ENV=production` turns off the test-payment mode.
- **Tests:** `npm test` (79 passing). The final browser run-through passed 33 of 33 checks.
- **Brand drawings:** `website/public/brand/` holds copies of `src/js/core.js`, `mascots.js`, `logos.js` and `packs.js`. Copy them again after editing those files.
- **Before going live:**
  - real prices and weights, ingredients and nutrition
  - Razorpay keys in `.env`, and `demo: false`
  - a reviewed version of the policy templates
  - company, FSSAI and GST details
  - a domain with HTTPS hosting (`website/README.md` has the steps)
  - `NODE_ENV=production`, `TRUST_PROXY=1`, `FORCE_HTTPS=1`, a persistent disk for `DATA_DIR`, and `DATA_KEY` set in the host's secrets
  - deleting the plaintext original `data/orders/GP-261105-KVE8.json` once that order has been checked in the dashboard (it has already been copied into the database)

## Where things stand (5 Nov 2026)
- **Instagram:** grid day is **today, Thu 5 Nov, 7:00–8:12 pm**. Nine teaser posts, captions, alt text and timings are in the plan. Fri 6 Nov is stories only; Sat 7 Nov at 12 pm is the gang-reveal carousel.
- **Done:**
  - The handle is **@gullypop.in everywhere**: website, packs, all brand-book artwork, `Images/` and the online brand book.
  - **Saturday's carousel is ready** in `Instagram/Sat 7 Nov - Meet the Gully Gang`: a black cover, five character slides with no flavour names, and a black outro.
  - **Profile mock-ups** are in `Instagram/Profile preview - desktop.png` and `- phone.png`.
- **Pending:**
  - **Reels:** only covers and storyboards exist (`Images/13 Reels Direction`). The videos still have to be shot and edited.
  - **Later posts:** the posts scheduled after Saturday still need checking against the checkerboard order and the no-flavour-reveal rule. They also need 4:5 versions and captions.
