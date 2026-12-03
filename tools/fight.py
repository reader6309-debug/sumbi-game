"""Functional check for combat: load the oreum next to a 잡귀, swing, throw 불씨, report enemy hp / shards."""
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    url, out = sys.argv[1], sys.argv[2]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome",
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 960, "height": 540})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
        await pg.goto(url)
        await pg.wait_for_function("window.__ready === true", timeout=240000)
        await pg.wait_for_function("!document.querySelector('#iris') || document.querySelector('#iris').style.background==='transparent'", timeout=240000)
        st = "JSON.stringify({hp: __combat.st.hp, br: Math.round(__combat.st.breath), p:[__player.tx,__player.ty]})"
        print("start", await pg.evaluate(st), flush=True)
        for k in sys.argv[3:]:
            if k.startswith("wait"): await pg.wait_for_timeout(int(k[4:]))
            elif k.startswith("shot"): await pg.screenshot(path=f"{out}_{k[4:]}.png", timeout=240000)
            else:
                await pg.keyboard.down(k); await pg.wait_for_timeout(120); await pg.keyboard.up(k)
            print(k, await pg.evaluate(st), flush=True)
        print("errors", errs[:5])
        await b.close()
asyncio.run(main())
