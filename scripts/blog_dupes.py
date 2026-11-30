#!/usr/bin/env python3
"""Count repeated sentences and eight-word sequences across blog article bodies."""

import argparse
import collections
import csv
import html
import os
import re
import sys
import time
import urllib.request
from html.parser import HTMLParser

BASE = "https://shynlicleaningservice.com"
UA = "Mozilla/5.0 (compatible; ShynliBlogCheck/1.0)"
SKIP_CLASSES = ("shynli-blog-quote-panel", "shynli-blog-featured", "shynli-blog-article__toc")
BLOCK = {"p", "li", "h1", "h2", "h3", "h4", "h5", "h6", "div", "section", "td", "th", "br", "dt", "dd", "blockquote"}
VOID = {"br", "img", "input", "meta", "link", "hr", "source", "wbr"}
WORD = re.compile(r"[^\W_]+(?:'[^\W_]+)*")


class ArticleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.skip_depth = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        cls = dict(attrs).get("class") or ""
        if self.depth == 0:
            if tag == "article" and "shynli-blog-article__content" in cls:
                self.depth = 1
            return
        if tag in VOID:
            if tag == "br":
                self.parts.append("\n")
            return
        self.depth += 1
        if self.skip_depth:
            self.skip_depth += 1
        elif any(c in cls for c in SKIP_CLASSES) or tag in ("form", "script", "style", "button", "label"):
            self.skip_depth = 1
        if tag in BLOCK:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if self.depth == 0 or tag in VOID:
            return
        self.depth -= 1
        if self.skip_depth:
            self.skip_depth -= 1
        if tag in BLOCK:
            self.parts.append("\n")

    def handle_data(self, data):
        if self.depth and not self.skip_depth:
            self.parts.append(data)


def article_text(raw_html):
    parser = ArticleText()
    parser.feed(raw_html)
    return "".join(parser.parts)


def norm(sentence):
    sentence = html.unescape(sentence).lower()
    sentence = sentence.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"')
    sentence = re.sub(r"\s+", " ", sentence).strip()
    return sentence.strip(" .!?;:,\"'")


def sentences(text, min_len):
    out = []
    for block in text.split("\n"):
        for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])", block.strip()):
            normalized = norm(sentence)
            if len(normalized) >= min_len:
                out.append(normalized)
    return out


def near_duplicates(article_texts):
    """Rank consecutive eight-word sequences found in five or more articles."""
    counts = collections.Counter()
    for text in article_texts:
        sequences = set()
        for block in text.splitlines():
            words = WORD.findall(norm(block))
            for start in range(len(words) - 7):
                sequences.add(tuple(words[start:start + 8]))
        counts.update(sequences)
    return sorted(((count, " ".join(sequence)) for sequence, count in counts.items() if count >= 5), reverse=True)


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read().decode("utf-8", "replace")


def load_live():
    sitemap = fetch(BASE + "/sitemap.xml")
    urls = [url for url in re.findall(r"<loc>([^<]+)</loc>", sitemap)
            if re.match(re.escape(BASE) + r"/blog/[^/]+/[^/]+/?$", url)]
    pages = {}
    for i, url in enumerate(urls, 1):
        pages[url.replace(BASE, "")] = fetch(url)
        time.sleep(0.4)
        if i % 25 == 0:
            print(f"fetched {i}/{len(urls)}", file=sys.stderr)
    return pages


def load_dir(directory):
    pages = {}
    for root, _, files in os.walk(directory):
        for name in files:
            if name.endswith(".html"):
                filename = os.path.join(root, name)
                with open(filename, encoding="utf-8", errors="replace") as file:
                    raw = file.read()
                canonical = re.search(r'<link[^>]+rel="canonical"[^>]+href="([^"]+)"', raw)
                path = (canonical.group(1) if canonical else filename).replace(BASE, "")
                if re.match(r"^/blog/[^/]+/[^/]+/?$", path) and "shynli-blog-article__content" in raw:
                    pages[path] = raw
    return pages


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--live", action="store_true")
    mode.add_argument("--dir")
    parser.add_argument("--csv", default="blog_duplicates.csv")
    parser.add_argument("--top", type=int, default=40)
    parser.add_argument("--min-len", type=int, default=40)
    args = parser.parse_args()

    pages = load_live() if args.live else load_dir(args.dir)
    texts = {url: article_text(markup) for url, markup in pages.items()}
    by_article = {url: sentences(text, args.min_len) for url, text in texts.items()}
    where = collections.defaultdict(set)
    for url, items in by_article.items():
        for sentence in set(items):
            where[sentence].add(url)

    rows = []
    for url, items in by_article.items():
        repeated = sum(len(where[sentence]) > 1 for sentence in items)
        rows.append((url, url.split("/")[2], len(items), repeated, round(100 * repeated / len(items), 1) if items else 0.0))
    rows.sort(key=lambda row: -row[4])
    with open(args.csv, "w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(["url", "topic", "sentences", "repeated_sentences", "repeat_share_pct"])
        for row in rows:
            writer.writerow([BASE + row[0], *row[1:]])

    shares = sorted(row[4] for row in rows)
    count = len(rows)
    print(f"articles: {count}")
    if count:
        print(f"mean share: {sum(shares)/count:.1f}%  median: {shares[count//2]:.1f}%")
        print(f"articles >30%: {sum(share > 30 for share in shares)}  >15%: {sum(share > 15 for share in shares)}")
    by_topic = collections.defaultdict(list)
    for row in rows:
        by_topic[row[1]].append(row[4])
    print("by topic:", ", ".join(
        f"{topic} {sum(values)/len(values):.0f}% ({len(values)})"
        for topic, values in sorted(by_topic.items(), key=lambda pair: -sum(pair[1])/len(pair[1]))
    ))
    common = sorted(((len(urls), sentence) for sentence, urls in where.items() if len(urls) > 1), reverse=True)
    print(f"sentences in 5+ articles: {sum(n >= 5 for n, _ in common)}")
    print(f"\nTop {args.top} repeated sentences (articles | sentence):")
    for n, sentence in common[:args.top]:
        print(f"{n:4d} | {sentence}")
    near = near_duplicates(texts.values())
    print(f"\n8-word sequences in 5+ articles: {len(near)}")
    print(f"Top {args.top} near-duplicates (articles | 8-word sequence):")
    for n, sequence in near[:args.top]:
        print(f"{n:4d} | {sequence}")
    print(f"\nCSV: {args.csv}")


if __name__ == "__main__":
    main()
