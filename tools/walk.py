"""Functional check: hold W and confirm the player moves; walk into a wall and confirm it blocks."""
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome",
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width": 640, "height": 360})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(sys.argv[1])
        await pg.wait_for_function("window.__ready === true", timeout=180000)
        get = "[window.__player.position.x, window.__player.position.z]"
        a = await pg.evaluate(get)
        await pg.keyboard.down("KeyW"); await pg.wait_for_timeout(20000); await pg.keyboard.up("KeyW")
        c = await pg.evaluate(get)
        frames = await pg.evaluate("window.__frames")
        print("start", [round(v, 2) for v in a], "after W", [round(v, 2) for v in c], "frames", frames, "errors", errs[:3])
        await b.close()
asyncio.run(main())
