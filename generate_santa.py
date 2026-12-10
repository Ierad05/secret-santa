import csv
import json
import random
import sys
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


CSV_FILE = Path("constraints.csv")
OUTPUT_JSON = Path("docs/data.json")
AVOID_RECIPROCAL = True
FORCE_SINGLE_CYCLE = True
SITE_URL = "https://ierad05.github.io/secret-santa/"
WISHLIST_URL = "https://secret-santa-wishlist.secret-santa-maraiche.workers.dev/wishlist"
FIXED_MATCHES = {"Kristine": "Patrick"}


def normalize(name: str) -> str:
    decomposed = unicodedata.normalize("NFKD", name.strip().casefold())
    return "".join(char for char in decomposed if not unicodedata.combining(char))


def load_constraints(filepath: Path) -> tuple[list[str], dict[str, list[str]]]:
    participants = []
    canonical_names = {}
    rows = []

    with filepath.open(encoding="utf-8-sig", newline="") as csv_file:
        reader = csv.DictReader(csv_file)
        if not reader.fieldnames or not {"giver", "forbidden"}.issubset(
            reader.fieldnames
        ):
            raise ValueError("constraints.csv must have giver and forbidden columns.")

        for line_number, row in enumerate(reader, start=2):
            giver = (row.get("giver") or "").strip()
            if not giver:
                continue
            normalized_giver = normalize(giver)
            if normalized_giver in canonical_names:
                raise ValueError(
                    f"Duplicate participant name on line {line_number}: {giver!r}."
                )
            canonical_names[normalized_giver] = giver
            participants.append(giver)
            rows.append((giver, line_number, row.get("forbidden") or ""))

    if len(participants) < 2:
        raise ValueError("Add at least two participants to constraints.csv.")

    allowed = {}
    for giver, line_number, forbidden_text in rows:
        forbidden = set()
        for raw_name in forbidden_text.split(";"):
            raw_name = raw_name.strip()
            if not raw_name:
                continue
            forbidden_name = canonical_names.get(normalize(raw_name))
            if forbidden_name is None:
                raise ValueError(
                    f"Unknown forbidden name {raw_name!r} on line {line_number}."
                )
            forbidden.add(forbidden_name)
        allowed[giver] = [
            person
            for person in participants
            if person != giver and person not in forbidden
        ]

    return participants, allowed


def solve(
    participants: list[str], allowed: dict[str, list[str]]
) -> dict[str, str] | None:
    if (
        len(set(FIXED_MATCHES.values())) != len(FIXED_MATCHES)
        or any(
            giver not in participants
            or receiver not in allowed.get(giver, [])
            for giver, receiver in FIXED_MATCHES.items()
        )
    ):
        return None

    assignment = {}
    used_recipients = set()
    fixed_recipients = set(FIXED_MATCHES.values())

    def creates_premature_cycle(giver: str, receiver: str) -> bool:
        if len(assignment) + 1 == len(participants):
            return False
        current = receiver
        while current in assignment:
            current = assignment[current]
            if current == giver:
                return True
        return False

    def backtrack() -> bool:
        if len(assignment) == len(participants):
            return True

        remaining = [person for person in participants if person not in assignment]
        giver = min(
            remaining,
            key=lambda person: sum(
                recipient not in used_recipients for recipient in allowed[person]
            ),
        )
        candidates = [
            recipient
            for recipient in allowed[giver]
            if recipient not in used_recipients
            and (
                recipient not in fixed_recipients
                or FIXED_MATCHES.get(giver) == recipient
            )
        ]
        if giver in FIXED_MATCHES:
            candidates = [
                recipient
                for recipient in candidates
                if recipient == FIXED_MATCHES[giver]
            ]
        random.shuffle(candidates)

        for receiver in candidates:
            if AVOID_RECIPROCAL and assignment.get(receiver) == giver:
                continue
            if FORCE_SINGLE_CYCLE and creates_premature_cycle(giver, receiver):
                continue

            assignment[giver] = receiver
            used_recipients.add(receiver)
            if backtrack():
                return True
            del assignment[giver]
            used_recipients.remove(receiver)
        return False

    return assignment.copy() if backtrack() else None


def create_wishlist_store() -> str:
    request = urllib.request.Request(
        "https://jsonblob.com/api/jsonBlob",
        data=b"{}",
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            location = response.headers.get("Location")
            if not location:
                raise RuntimeError("The wishlist service returned no store URL.")
            store_url = urllib.parse.urljoin(request.full_url, location)
            parsed_url = urllib.parse.urlparse(store_url)
            if parsed_url.scheme != "https" or parsed_url.netloc != "jsonblob.com":
                raise RuntimeError("The wishlist service returned an invalid store URL.")
            return store_url
    except (urllib.error.URLError, TimeoutError, OSError, RuntimeError) as error:
        print(
            f"Warning: Could not create a wishlist store: {error}",
            file=sys.stderr,
        )
        return ""


def get_wishlist_store_url() -> str:
    if not WISHLIST_URL:
        return create_wishlist_store()

    parsed_url = urllib.parse.urlparse(WISHLIST_URL)
    if parsed_url.scheme != "https" or not parsed_url.netloc:
        raise ValueError("WISHLIST_URL must be a valid HTTPS URL.")
    return WISHLIST_URL


def main() -> int:
    try:
        participants, allowed = load_constraints(CSV_FILE)
    except (OSError, ValueError, csv.Error) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1

    assignment = solve(participants, allowed)
    if assignment is None:
        print(
            "Error: No valid draw is possible with these constraints.",
            file=sys.stderr,
        )
        return 1

    try:
        wishlist_url = get_wishlist_store_url()
    except ValueError as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    payload = {
        "wishlist_url": wishlist_url,
        "matches": {giver: assignment[giver] for giver in sorted(participants)},
    }
    try:
        OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT_JSON.write_text(
            json.dumps(payload, indent=2, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
    except OSError as error:
        print(f"Error: Could not write {OUTPUT_JSON}: {error}", file=sys.stderr)
        return 1

    print(
        "[FR] Le tirage du Secret Santa est prêt ! Découvrez votre cadeau à offrir "
        f"ici : {SITE_URL}\n"
        "[EN] The Secret Santa draw is ready! Find out who you are buying for "
        f"here: {SITE_URL}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
