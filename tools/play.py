"""Drive the game in headless Chrome: walk to an NPC, talk, and screenshot the dialogue.
usage: python3 -I tools/play.py <url> <out_prefix>"""
import asyncio, sys
from playwright.async_api import async_playwright
url, out = sys.argv[1], sys.argv[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome",
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 1600, "height": 900})
        logs = []
        pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
        pg.on("pageerror", lambda e: logs.append(f"PAGEERR {e}"))
        await pg.goto(url)
        await pg.wait_for_function("window.__ready === true", timeout=180000)
        # walk forward a little, then talk
        await pg.keyboard.down("KeyW"); await pg.wait_for_timeout(2500); await pg.keyboard.up("KeyW")
        await pg.wait_for_timeout(1500)
        prompt = await pg.inner_text("#prompt")
        await pg.keyboard.press("KeyE"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f"{out}.png", timeout=240000)
        print("prompt:", prompt, "| dialog:", await pg.inner_text("#dialog .jeju"))
        print("\n".join(logs[:20]) or "no errors")
        await b.close()
asyncio.run(main())
