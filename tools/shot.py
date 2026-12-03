"""Render the built game in headless Chrome and save screenshots.
usage: python3 -I tools/shot.py <url> <out_prefix> [w h]
Camera presets are passed as ?cam=... query strings by the caller.
"""
import asyncio, sys
from playwright.async_api import async_playwright

url, out = sys.argv[1], sys.argv[2]
w, h = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1600, 900)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome",
                                    args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                                          "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": w, "height": h})
        logs = []
        pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error",) else None)
        pg.on("pageerror", lambda e: logs.append(f"PAGEERR {e}"))
        await pg.goto(url)
        await pg.wait_for_function("window.__ready === true", timeout=180000)
        await pg.wait_for_function("window.__done === true || !location.search.includes('still')", timeout=300000)
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f"{out}.png", timeout=240000)
        print("\n".join(logs[:20]) or "no errors")
        await b.close()

asyncio.run(main())
