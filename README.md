# Secret Santa Generator

A reusable Secret Santa draw generator with a bilingual, static website for revealing matches and sharing gift ideas. It uses Python's standard library and runs on GitHub Pages.

## What it does

- Reads `constraints.csv` and finds a valid draw using a backtracking solver with a minimum-remaining-values heuristic.
- Ignores letter case and accents when matching forbidden names (for example, `Noé` and `noe`).
- By default, avoids reciprocal matches and makes the draw one cycle containing every participant. Change `AVOID_RECIPROCAL` or `FORCE_SINGLE_CYCLE` in `generate_santa.py` if your group wants different rules.
- `FIXED_MATCHES` in `generate_santa.py` preserves any already-promised pair when generating a new draw. The current draw keeps Kristine assigned to Patrick.
- Writes `docs/data.json`; wishlists use the public Cloudflare Worker and KV namespace in `worker/`.
- Prints one French/English message with only the website link; it does not print match assignments.

## Set up your own draw

1. Fork or clone this repository. In `generate_santa.py`, set `SITE_URL` to your GitHub Pages URL.
2. Edit `constraints.csv`. Keep the two headers `giver,forbidden`; use one participant per row and separate forbidden names with semicolons:

   ```csv
   giver,forbidden
   Alice,Bob;Chloé
   Bob,Alice
   Chloé,
   ```

   Every forbidden name must match a participant, ignoring accents and case. Do not list a participant as forbidden from themselves; self-assignments are already excluded.
3. Use Python 3.10 or later and run the generator from the repository root:

   ```sh
   python3 generate_santa.py
   ```

   A successful run replaces `docs/data.json` with the new matches and wishlist URL. If `WISHLIST_URL` is empty, the script tries to provision a JSONBlob store; if that fails, the draw is still written and the warning is printed to standard error.
4. Review and commit `docs/data.json` to your fork. It is intentionally part of the repository and must be included in the published site.
5. In your fork's **Settings → Pages**, choose the `main` branch and `/docs` folder as the publishing source. After GitHub Pages finishes deploying, open the URL in `SITE_URL` and share it with the group.

To try the website locally after generating data, run this from the repository root and open `http://localhost:8000`:

```sh
python3 -m http.server --directory docs 8000
```

## Configure the wishlist backend

The static GitHub Pages site cannot store edits itself. This repository includes a Cloudflare Worker that reads and writes the shared wishlist through the KV namespace configured in `worker/wrangler.jsonc`.

1. Install Node.js, then authenticate Wrangler with your Cloudflare account:

   ```sh
   npx wrangler login
   ```

2. Deploy the Worker from the repository root:

   ```sh
   npx wrangler deploy --config worker/wrangler.jsonc
   ```

   Wrangler prints the public Worker URL after deployment, usually in the form `https://secret-santa-wishlist.<your-account-subdomain>.workers.dev`.
3. For the current draw, set `wishlist_url` in `docs/data.json` to that URL followed by `/wishlist`, then commit and push `docs/data.json` so GitHub Pages publishes it. Do not rerun the generator just to set this URL: each run creates a new draw.
4. Before generating future draws, set `WISHLIST_URL` in `generate_santa.py` to the same `/wishlist` URL. The generator will then reuse this backend.

The Worker allows browser requests from `https://ierad05.github.io` and `http://localhost:8000`. Forks using a different Pages origin should update `SITE_ORIGIN` in `worker/wrangler.jsonc`.

Run the Worker tests with Node.js:

```sh
node --test worker/test/index.test.mjs
```

## How the website works

The site asks the participant to select their name, confirm that nobody else is looking, then shows their recipient and the recipient's gift ideas. There is no PIN, account, or login. The language button switches between French and English.

Wishlist reads and updates are sent directly from the browser to the public Worker URL in `docs/data.json`. Wishlist entries are public and editable by anyone; do not put private or sensitive information there. The site provides social privacy only: `docs/data.json` contains every match and can be inspected by anyone who visits the repository or website. The confirmation screen is a reminder, not access control. Because the wishlist API is anonymous, it cannot prevent outsiders from changing the shared list or simultaneous edits from overwriting one another.

Run the generator only when you intend to create a new draw. A new run changes the assignments. It creates a new JSONBlob wishlist only when `WISHLIST_URL` is empty and JSONBlob provisioning succeeds.
