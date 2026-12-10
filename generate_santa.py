import base64
import csv
import json
import os
import random
import unicodedata
import urllib.request

# --- CONFIGURATION ---
CSV_FILE = "constraints.csv"
OUTPUT_JSON = "docs/data.json"
AVOID_RECIPROCAL = True
FORCE_SINGLE_CYCLE = True
SITE_URL = "https://YOUR_USERNAME.github.io/secret-santa/"


def normalize(name: str) -> str:
    nfkd = unicodedata.normalize("NFKD", name.strip().lower())
    return "".join(c for c in nfkd if not unicodedata.combining(c))


def load_constraints(filepath: str):
    participants = []
    canonical_map = {}
    raw_forbidden = {}

    with open(filepath, mode="r", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            giver = row["giver"].strip()
            if not giver:
                continue
            participants.append(giver)
            canonical_map[normalize(giver)] = giver
            forbidden_list = [
                x.strip() for x in row.get("forbidden", "").split(";") if x.strip()
            ]
            raw_forbidden[giver] = forbidden_list

    allowed = {}
    for giver in participants:
        forbidden_canonical = {
            canonical_map[normalize(f)]
            for f in raw_forbidden[giver]
            if normalize(f) in canonical_map
        }
        allowed[giver] = [
            p for p in participants if p != giver and p not in forbidden_canonical
        ]

    return participants, allowed


def solve(participants, allowed):
    assignment = {}
    used = set()

    def creates_premature_cycle(giver, receiver):
        if len(assignment) + 1 == len(participants):
            return False
        curr = receiver
        while curr in assignment:
            curr = assignment[curr]
            if curr == giver:
                return True
        return False

    def backtrack():
        if len(assignment) == len(participants):
            return True

        unassigned = [p for p in participants if p not in assignment]
        giver = min(
            unassigned, key=lambda p: sum(1 for r in allowed[p] if r not in used)
        )
        candidates = [r for r in allowed[giver] if r not in used]
        random.shuffle(candidates)

        for receiver in candidates:
            if AVOID_RECIPROCAL and assignment.get(receiver) == giver:
                continue
            if FORCE_SINGLE_CYCLE and creates_premature_cycle(giver, receiver):
                continue

            assignment[giver] = receiver
            used.add(receiver)
            if backtrack():
                return True
            del assignment[giver]
            used.remove(receiver)

        return False

    return assignment if backtrack() else None


def obfuscate(text: str, pin: str) -> str:
    key = pin.encode("utf-8")
    raw = text.encode("utf-8")
    xored = bytes(b ^ key[i % len(key)] for i, b in enumerate(raw))
    return base64.b64encode(xored).decode("ascii")


def create_wishlist_store() -> str:
    """Creates a free public JSON store on jsonblob.com and returns its URL."""
    req = urllib.request.Request(
        "https://jsonblob.com/api/jsonBlob",
        data=b"{}",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            location = resp.headers.get("Location", "")
            if location.startswith("http"):
                return location.replace("http://", "https://")
            blob_id = location.rstrip("/").split("/")[-1]
            return f"https://jsonblob.com/api/jsonBlob/{blob_id}"
    except Exception as e:
        print(f"Warning: Could not auto-create wishlist store ({e}).")
        return ""


def main():
    participants, allowed = load_constraints(CSV_FILE)
    result = solve(participants, allowed)

    if not result:
        print("ERROR: No valid draw possible with the current constraints.csv.")
        return

    wishlist_url = create_wishlist_store()

    os.makedirs("docs", exist_ok=True)
    web_payload = {
        "wishlist_url": wishlist_url,
        "participants": {},
    }

    print("=" * 60)
    print("PREFORMATTED MESSAGES (COPY & PASTE TO EACH PERSON)")
    print("=" * 60)

    for giver in sorted(participants):
        receiver = result[giver]
        pin = f"{random.randint(1000, 9999)}"
        web_payload["participants"][giver] = {
            "token": obfuscate(receiver, pin),
        }

        print(f"\n--- {giver.upper()} (PIN: {pin}) ---")
        print(
            f"[FR] Salut {giver} ! Pour le Secret Santa de cette année, tu offres un cadeau à : {receiver}.\n"
            f"Tu peux aussi voir sa liste d'envies (ou ajouter la tienne) sur le site : {SITE_URL} (Ton code secret : {pin})"
        )
        print(
            f"[EN] Hi {giver}! For this year's Secret Santa, you are buying a gift for: {receiver}.\n"
            f"You can check their wishlist (or add your own) on the website: {SITE_URL} (Your secret PIN: {pin})"
        )

    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(web_payload, f, indent=2, ensure_ascii=False)

    print("\n" + "=" * 60)
    print(f"Wishlist Store URL: {wishlist_url}")
    print(f"Website data saved to {OUTPUT_JSON}. Push to GitHub to publish!")


if __name__ == "__main__":
    main()