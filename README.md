# Secret Santa Generator + Accessible Website

A zero-dependency Python solver and bilingual (French/English) GitHub Pages website for family or group Secret Santa draws.

## Features
- **CSV-based constraints:** List each participant and everyone they cannot gift to (family circles, previous years).
- **Accent & case insensitive:** Handles `Noé` vs `noe` or `Raphaël` vs `raphael` automatically.
- **Bilingual messages:** Outputs ready-to-send French and English messages with a unique 4-digit PIN per person.
- **Accessible website:** Large fonts, high contrast, 3-step guided flow, and a 1-click language switch designed for older relatives.
- **Serverless wishlists:** Uses GitHub Issues (`wishlist` label) to store and display gift ideas without a database.

## Setup Instructions

1. **Fork or clone this repository.**
2. **Edit `constraints.csv`:**
   - Column 1 (`giver`): Participant's name.
   - Column 2 (`forbidden`): Semicolon-separated list (`;`) of people they cannot draw.
3. **Configure `generate_santa.py`:**
   - Update `GITHUB_REPO` (e.g., `"alice/family-secret-santa"`) and `SITE_URL`.
4. **Run the script:**
   ```bash
   python generate_santa.py