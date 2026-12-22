#!/usr/bin/env python3
"""Regenerate episodes.json (the TV Serials static fallback).

The serials page normally gets its latest-episode list live from the
minter (?latest=1); episodes.json next to entertainment.html is the
static copy it falls back to, so it should never be weeks stale.

Pipeline (same as the minter's ?latest=1):
  1. Fetch the 50-item RSS feed (/feed.xml) from the first catalogue
     host that answers with a usable feed. The same catalogue is
     syndicated to several same-platform hosts, so they fail over.
  2. Episode numbers are not in the feed; they are read from the
     homepage episode cards (guid -> number) of the same host.
     Numbers already known from the previous episodes.json are kept
     when the homepage no longer shows that card.
  3. Write the newest 50 episodes, newest first, in the shape the
     page expects. No show is filtered out -- Bigg Boss serial
     episodes stay in the catalog whenever the feed carries them.
     Resolved stream URLs are never stored; links are episode pages.

Safety guards: refuses to overwrite when every host fails, when a
feed parses to fewer than 20 episodes, or when the freshest episode
found is older than the one already in episodes.json (a stale or
gated mirror must not roll the fallback backwards).

Usage:
  python3 scripts/update-episodes.py            # refresh in place
  python3 scripts/update-episodes.py --dry-run  # print, write nothing

Automation: this repo has no workflow yet (the Muse GitHub App
cannot push .github/workflows/*). To refresh every 6 hours, add
.github/workflows/update-episodes.yml via the GitHub web UI with:

  name: Refresh episodes.json
  on:
    schedule:
      - cron: "17 */6 * * *"
    workflow_dispatch:
  permissions:
    contents: write
  concurrency: update-episodes
  jobs:
    refresh:
      runs-on: ubuntu-latest
      steps:
        - uses: actions/checkout@v4
        - uses: actions/setup-python@v5
          with:
            python-version: "3.12"
        - run: python3 scripts/update-episodes.py
        - name: Commit if changed
          run: |
            if git diff --quiet -- episodes.json; then
              echo "episodes.json unchanged"
            else
              git config user.name "github-actions[bot]"
              git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
              git add episodes.json
              git commit -m "Refresh episodes.json fallback"
              git push
            fi
"""

import argparse
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

# Same catalogue hosts, same order, as the minter's list resolver.
HOSTS = [
    "https://www.desitashan.su",
    "https://www.desitv.su",
    "https://apnetv.com.in",
    "https://desitv.com.in",
    "https://gogoserial.org.in",
    "https://desitashan.com.in",
]
CANONICAL = "https://www.desitashan.su"
MAX_EPISODES = 50
MIN_USABLE = 20
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0 Safari/537.36"
    )
}
TITLE = re.compile(
    r"^(?P<show>.*?) (?P<day>\d{1,2})(?:st|nd|rd|th) "
    r"(?P<month>[A-Za-z]+) (?P<year>\d{4}) Full Episode \| (?P<channel>.+)$"
)
GUID_TAIL = re.compile(r"/([a-f0-9]{16})/?$")
CARD = re.compile(
    r'<article class="(?:spotlight-item|card has-date)"[^>]*>.*?</article>',
    re.S,
)
CARD_LINK = re.compile(r'<a href="/[^"]+/([a-f0-9]{16})/"')
CARD_NUMBER = re.compile(r'episode-number-card"[^>]*>Episode (\d+)<')


def get(url, timeout=25):
    # The primary host occasionally drops connections; one retry, then
    # the caller's host failover takes over.
    last_error = None
    for _ in range(2):
        try:
            request = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read().decode("utf-8", "replace")
        except Exception as error:
            last_error = error
    raise last_error


def episodes_from_feed(xml_text):
    """Parse feed items into episode dicts; skip anything unparseable."""
    root = ET.fromstring(xml_text)
    media = {"media": "http://search.yahoo.com/mrss/"}
    episodes = []
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        match = TITLE.match(title)
        guid = GUID_TAIL.search(link)
        if not match or not guid:
            continue
        thumb = item.find("media:thumbnail", media)
        path = re.sub(r"^https?://[^/]+", "", link)
        poster = thumb.get("url", "") if thumb is not None else ""
        # Same media cache on every skin; keep posters on the canonical
        # host so the fallback does not depend on which mirror answered.
        poster_path = re.sub(r"^https?://[^/]+", "", poster)
        if poster_path.startswith(("/media-cache/", "/images/")):
            poster = CANONICAL + poster_path
        episodes.append(
            {
                "channel": match.group("channel").strip(),
                "date": "{} {} {}".format(
                    match.group("day"), match.group("month"), match.group("year")
                ),
                "episode": None,
                "guid": guid.group(1),
                "link": CANONICAL + path,
                "poster": poster,
                "pubDate": (item.findtext("pubDate") or "").strip(),
                "show": match.group("show").strip(),
            }
        )
    return episodes


def numbers_from_homepage(host):
    """guid -> episode number from the host's homepage cards (best effort)."""
    try:
        html = get(host + "/")
    except Exception:
        return {}
    numbers = {}
    for card in CARD.findall(html):
        link = CARD_LINK.search(card)
        number = CARD_NUMBER.search(card)
        if link and number:
            numbers[link.group(1)] = int(number.group(1))
    return numbers


def newest_pub(episodes):
    stamps = []
    for ep in episodes:
        try:
            stamps.append(parsedate_to_datetime(ep["pubDate"]))
        except Exception:
            pass
    return max(stamps) if stamps else None


def load_existing(path):
    try:
        with open(path, encoding="utf-8") as handle:
            data = json.load(handle)
        if isinstance(data.get("episodes"), list):
            return data
    except Exception:
        pass
    return {"episodes": []}


def refresh(out_path, dry_run=False):
    existing = load_existing(out_path)
    known_numbers = {
        ep["guid"]: ep["episode"]
        for ep in existing["episodes"]
        if ep.get("guid") and ep.get("episode") is not None
    }
    existing_newest = newest_pub(existing["episodes"])

    chosen = None
    for host in HOSTS:
        try:
            episodes = episodes_from_feed(get(host + "/feed.xml"))
        except Exception as error:
            print("skip {}: {}".format(host, error), file=sys.stderr)
            continue
        if len(episodes) < MIN_USABLE:
            print(
                "skip {}: only {} usable episodes".format(host, len(episodes)),
                file=sys.stderr,
            )
            continue
        chosen = (host, episodes[:MAX_EPISODES])
        break
    if chosen is None:
        print("no catalogue host gave a usable feed; keeping old file",
              file=sys.stderr)
        return 1

    host, episodes = chosen
    fresh_newest = newest_pub(episodes)
    if existing_newest and fresh_newest and fresh_newest < existing_newest:
        print(
            "feed from {} is older than episodes.json ({} < {}); refusing"
            .format(host, fresh_newest, existing_newest),
            file=sys.stderr,
        )
        return 1

    numbers = numbers_from_homepage(host)
    for ep in episodes:
        ep["episode"] = numbers.get(ep["guid"], known_numbers.get(ep["guid"]))

    payload = {
        "domain_fallbacks": existing.get(
            "domain_fallbacks",
            [CANONICAL + "/", "https://desitashan.com.in/",
             "https://desitashantv.net/"],
        ),
        "episodes": episodes,
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": host + "/feed.xml",
        "source_note": (
            "Static fallback snapshot of the 50-item catalogue RSS feed, "
            "refreshed by scripts/update-episodes.py (same feed + homepage "
            "episode-number pipeline as the minter's ?latest=1, with host "
            "failover). Posters come from the feed thumbnails; episode is "
            "null when no number was found. No show is filtered out. "
            "Resolved stream URLs are never stored."
        ),
    }
    numbered = sum(1 for ep in episodes if ep["episode"] is not None)
    bigg_boss = [ep["show"] for ep in episodes
                 if "bigg boss" in ep["show"].lower()]
    print(
        "{} episodes from {} ({} .. {}), {} with episode numbers, "
        "Bigg Boss entries: {}".format(
            len(episodes), payload["source"], episodes[-1]["date"],
            episodes[0]["date"], numbered, bigg_boss or "none in latest 50",
        )
    )
    if dry_run:
        print(json.dumps(payload, indent=2, ensure_ascii=False, sort_keys=True))
        return 0
    with open(out_path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False, sort_keys=True)
        handle.write("\n")
    print("wrote {}".format(out_path))
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--out",
        default=os.path.join(
            os.path.dirname(os.path.abspath(__file__)), "..", "episodes.json"
        ),
        help="episodes.json path (default: repo root)",
    )
    parser.add_argument("--dry-run", action="store_true",
                        help="print the payload instead of writing it")
    args = parser.parse_args()
    return refresh(os.path.normpath(args.out), dry_run=args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
