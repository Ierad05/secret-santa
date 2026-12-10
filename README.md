# Secret Santa Generator

A reusable Secret Santa draw generator with a bilingual, static website for revealing matches and sharing gift ideas. It uses Python's standard library and runs on GitHub Pages.

## What it does

- Reads `constraints.csv` and finds a valid draw using a backtracking solver with a minimum-remaining-values heuristic.
- Ignores letter case and accents when matching forbidden names (for example, `Noé` and `noe`).
- By default, avoids reciprocal matches and makes the draw one cycle containing every participant. Change `AVOID_RECIPROCAL` or `FORCE_SINGLE_CYCLE` in `generate_santa.py` if your group wants different rules.
- Writes `docs/data.json` and tries to provision a public JSONBlob wishlist store.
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

   A successful run replaces `docs/data.json` with the new matches and wishlist URL. If wishlist provisioning fails, the draw is still written and the warning is printed to standard error; the website can reveal matches, but shared wishlists will be unavailable until you configure a working store URL.
4. Review and commit `docs/data.json` to your fork. It is intentionally part of the repository and must be included in the published site.
5. In your fork's **Settings → Pages**, choose the `main` branch and `/docs` folder as the publishing source. After GitHub Pages finishes deploying, open the URL in `SITE_URL` and share it with the group.

To try the website locally after generating data, run this from the repository root and open `http://localhost:8000`:

```sh
python3 -m http.server --directory docs 8000
```

## How the website works

The site asks the participant to select their name, confirm that nobody else is looking, then shows their recipient and the recipient's gift ideas. There is no PIN, account, or login. The language button switches between French and English.

Wishlist reads and updates are sent directly from the browser to the public JSONBlob URL in `docs/data.json`. Wishlist entries are public and editable by anyone with access to that URL; do not put private or sensitive information there. The site provides social privacy only: `docs/data.json` contains every match and can be inspected by anyone who visits the repository or website. The confirmation screen is a reminder, not access control. A public read/write JSON store also cannot prevent simultaneous edits from overwriting one another.

Run the generator only when you intend to create a new draw. A new run changes the assignments and provisions a new empty wishlist store.
