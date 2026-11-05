"""Export every artboard in the GULLY POP brand book as a PNG.

Renders "GULLY POP Brand Book.html" in the local Google Chrome (headless, via Playwright)
and writes Images/<chapter>/<NNN name>.png. Re-run after `node build.mjs` to refresh.
"""
import re
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
BOOK = ROOT / "GULLY POP Brand Book.html"
OUT = ROOT / "Images"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
LONG_SIDE = 1600  # target px on the longest side
MIN_SCALE, MAX_SIDE = 2, 3600

COLLECT = """() => {
  document.querySelectorAll('.pack-panel[hidden]').forEach((el) => el.removeAttribute('hidden'));
  const out = [], seen = new Set();
  const svgs = [...document.querySelectorAll('main svg')].filter((s) =>
    !s.parentElement.closest('svg') && !s.closest('.ch-head') && s.getAttribute('aria-hidden') !== 'true' || (s.closest('.frame, .phone, figure') && !s.parentElement.closest('svg') && !s.closest('.ch-head')));
  svgs.forEach((s) => {
    const r = s.getBoundingClientRect();
    if (r.width < 90 || !s.viewBox.baseVal || !s.viewBox.baseVal.width) return;
    const sec = s.closest('section[data-sec]');
    const html = s.outerHTML, key = sec.id + '|' + html.length + '|' + html.slice(0, 4000);
    if (seen.has(key)) return;
    seen.add(key);
    const fig = s.closest('figure');
    const solo = fig && fig.querySelectorAll('svg').length - fig.querySelectorAll('svg svg').length === 1;
    const cap = fig && (fig.querySelector('figcaption b') || fig.querySelector('figcaption .label'));
    out.push({
      i: out.length,
      chapter: sec.dataset.no ? `${sec.dataset.no} ${sec.dataset.title.replace('&amp;', '&')}` : '00 Cover',
      name: (solo && cap && cap.textContent.trim()) || s.getAttribute('aria-label') || (cap && cap.textContent.trim()) || 'artboard',
      w: s.viewBox.baseVal.width, h: s.viewBox.baseVal.height,
    });
    s.setAttribute('data-exp', out.length - 1);
  });
  return out;
}"""

STAGE = """([i, w, h]) => {
  let st = document.getElementById('__stage');
  if (!st) {
    st = document.createElement('div');
    st.id = '__stage';
    st.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;line-height:0;visibility:visible';
    document.body.appendChild(st);
  }
  const c = document.querySelector(`[data-exp="${i}"]`).cloneNode(true);
  c.removeAttribute('data-exp');
  c.style.cssText = `width:${w}px;height:${h}px;display:block;max-width:none;border-radius:0`;
  st.replaceChildren(c);
}"""


def clean(name: str) -> str:
    name = re.sub(r'[\\/:*?"<>|\n\r\t]+', " ", name)
    name = re.sub(r"\s+", " ", name).strip(" .")
    return name[:80] or "artboard"


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True)
        page = browser.new_page(viewport={"width": 1400, "height": 1000})
        page.goto(BOOK.as_uri(), wait_until="load")
        page.wait_for_function("document.fonts.status === 'loaded' && !document.querySelector('[aria-busy]')", timeout=120_000)
        page.wait_for_timeout(500)
        items = page.evaluate(COLLECT)
        # hide the book with opacity (visibility would also blank the clip-paths and patterns it holds) and make the ground transparent
        page.add_style_tag(content="html,body{background:transparent!important} main,nav,footer{opacity:0!important}")
        page.set_viewport_size({"width": 3700, "height": 3700})
        counts: dict[str, int] = {}
        for it in items:
            k = max(MIN_SCALE, LONG_SIDE / max(it["w"], it["h"]))
            k = min(k, MAX_SIDE / max(it["w"], it["h"]))
            w, h = round(it["w"] * k), round(it["h"] * k)
            page.evaluate(STAGE, [it["i"], w, h])
            folder = OUT / clean(it["chapter"])
            folder.mkdir(parents=True, exist_ok=True)
            n = counts[it["chapter"]] = counts.get(it["chapter"], 0) + 1
            page.locator("#__stage").screenshot(path=str(folder / f"{n:03d} {clean(it['name'])}.png"), omit_background=True)
        browser.close()
    total = sum(counts.values())
    print(f"exported {total} images into {OUT}")
    for ch, n in counts.items():
        print(f"  {ch}: {n}")


if __name__ == "__main__":
    main()
