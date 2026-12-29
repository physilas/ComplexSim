"""Mobile-layout, live-update, tooltip, PWA update, and offline regression test.

Requires Python Playwright and a Chromium install:
  python -m pip install playwright
  python -m playwright install chromium
  python tests/ui.test.py
Set CHROMIUM_PATH to use an existing executable.
"""
import json
import os
import shutil
import subprocess
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def run(root, port):
    version = json.loads((root / "version.json").read_text())["version"]
    major, minor, patch = (int(x) for x in version.split("."))
    next_version = f"{major}.{minor}.{patch+1}"
    with sync_playwright() as p:
        launch = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage"])
        if os.environ.get("CHROMIUM_PATH"):
            launch["executable_path"] = os.environ["CHROMIUM_PATH"]
        browser = p.chromium.launch(**launch)
        context = browser.new_context(viewport={"width":393,"height":852},device_scale_factor=3,is_mobile=True,has_touch=True)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{port}/")
        page.wait_for_selector("#world-map")
        assert page.locator("#chart-current-scope").inner_text() == "Gesamte Welt"
        page.select_option("#map-metric", "trade")
        page.select_option("#chart-scope", "region")
        page.select_option("#chart-metric", "debt")
        assert page.locator("#chart-current-scope").inner_text() == "Europäische Union"
        expected = page.locator("#region-live .metric-list div").filter(has_text="Staatsschulden / BIP").locator("dd").inner_text()
        assert page.locator("#chart-current-value").inner_text() == expected
        page.evaluate('window._nodes = Object.fromEntries(["main-content","map-metric","chart-metric","chart-scope","world-map","region-live","mobile-scenarios","speed-select","economy-table"].map(id=>[id,document.getElementById(id)]))')
        page.locator("#play-btn").click()
        page.evaluate('document.getElementById("region-live").scrollIntoView({block:"center"})')
        page.wait_for_timeout(200)
        before = page.evaluate('({scroll:scrollY,y:document.getElementById("region-live").getBoundingClientRect().top})')
        page.wait_for_timeout(3700)
        after = page.evaluate('({scroll:scrollY,y:document.getElementById("region-live").getBoundingClientRect().top,ids:Object.entries(_nodes).every(([id,n])=>n===document.getElementById(id)),metric:document.getElementById("map-metric").value})')
        assert after["ids"] and after["metric"] == "trade"
        assert abs(after["scroll"]-before["scroll"]) < 2 and abs(after["y"]-before["y"]) < 2, (before,after)
        page.locator("#map-metric").focus()
        page.wait_for_timeout(1900)
        assert page.evaluate('document.activeElement?.id==="map-metric" && _nodes["map-metric"]===document.getElementById("map-metric")')
        print("Stable scroll position, DOM identity, and select focus")
        page.locator("#world-map").scroll_into_view_if_needed()
        box = page.locator("#world-map").bounding_box()
        scale = min((box["width"]-18)/360,(box["height"]-20)/148)
        page.locator("#world-map").tap(position={"x":box["width"]/2-100*scale,"y":box["height"]/2-(40-12)*scale})
        page.wait_for_timeout(250)
        assert "USA" in page.locator("#map-tip").inner_text()
        assert page.locator("#chart-current-scope").inner_text() == "USA"
        assert page.locator("#map-tip").evaluate("e=>e.classList.contains('visible')")
        page.wait_for_timeout(1450)
        assert page.locator("#map-tip").evaluate("e=>e.classList.contains('visible')")
        page.wait_for_timeout(1700)
        assert not page.locator("#map-tip").evaluate("e=>e.classList.contains('visible')")
        print("Pinned tooltip stays visible through ticks and fades after 3s")
        page.locator("#play-btn").click()
        page.locator("#mobile-nav [data-page=economy]").click()
        page.evaluate('window._policy=document.getElementById("policy-rate")')
        page.locator("#play-btn").click()
        page.wait_for_timeout(1900)
        assert page.evaluate('_policy===document.getElementById("policy-rate")')
        page.locator("#play-btn").click()
        page.locator(".region-tabs [data-page=trade]").click()
        page.wait_for_selector("#trade-partner")
        page.select_option("#trade-partner","CHN")
        page.select_option("#trade-mode","manual")
        page.evaluate('window._tradeNodes=[document.getElementById("trade-partner"),document.getElementById("trade-extra"),document.getElementById("trade-mode")]')
        page.locator("#trade-extra").evaluate("e=>{e.value=30;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        assert "30,0" in page.locator("#trade-extra-now").inner_text()
        assert "Manuell" in page.locator('[data-trade="linkMode"]').inner_text()
        page.locator("#year-btn").evaluate("e=>e.click()")
        assert page.evaluate('_tradeNodes.every(e=>e===document.getElementById(e.id)) && document.getElementById("trade-partner").value==="CHN" && document.getElementById("trade-extra").value==="30"')
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        print("Trade controls, manual link, partner details, and mobile overflow verified")
        page.locator("#mobile-nav [data-page=finance]").click()
        page.wait_for_selector("#finance-partner")
        assert page.locator('[data-fin="interest"]').inner_text().endswith("$")
        page.select_option("#gov-mode","manual")
        assert page.locator("#gov-mode").input_value()=="manual"
        page.select_option("#gov-mode","auto")
        page.locator("#step-btn").click()
        assert page.locator('[data-gov="decision"]').inner_text()
        assert page.locator('[data-fin="haircut"]').inner_text().endswith("$")
        page.select_option("#finance-partner", "CHN")
        page.evaluate('window._financeNodes=[document.getElementById("finance-partner"),document.getElementById("budget-education")]')
        page.locator("#finance-partner").focus()
        page.locator("#year-btn").evaluate("e=>e.click()")
        assert page.evaluate('_financeNodes[0]===document.getElementById("finance-partner") && _financeNodes[1]===document.getElementById("budget-education") && document.getElementById("finance-partner").value==="CHN"')
        page.locator("#budget-education").evaluate("e=>{e.value=60;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        expected = page.evaluate('pct(WSL.F.shares(R().finance.weights).education*100)')
        assert page.locator('[data-fin="weight-education"]').inner_text() == expected
        assert page.locator("#budget-mode").input_value() == "manual"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        print("Finance controls, creditor detail, percentage allocation, and mobile overflow verified")
        page.locator("#mobile-nav [data-page=economy]").click()
        page.locator(".region-tabs [data-page=structure]").click()
        page.wait_for_selector("[data-struct=population]")
        assert page.locator(".age-row").count()==21
        page.evaluate('window._struct=document.querySelector("[data-struct=population]")')
        page.locator("#year-btn").evaluate("e=>e.click()")
        assert page.evaluate('_struct===document.querySelector("[data-struct=population]")')
        assert page.locator(".demo-pyramid .age-track.left").count() == 21
        assert page.locator(".demo-pyramid .age-track.right").count() == 21
        page.select_option("#demo-metric","fertility")
        page.select_option("#demo-partner","CHN")
        page.locator("#demo-family").evaluate("e=>{e.value=60;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.locator("#demo-open").evaluate("e=>{e.value=35;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        assert page.locator("#demo-mode").input_value()=="manual"
        assert "60,0" in page.locator("#demo-family-now").inner_text()
        assert "35,0" in page.locator("#demo-open-now").inner_text()
        page.evaluate('window._demoNodes=["demo-family","demo-open","demo-partner","demo-metric","demo-chart"].map(id=>document.getElementById(id))')
        page.locator("#year-btn").evaluate("e=>e.click()")
        assert page.evaluate('_demoNodes.every(e=>e===document.getElementById(e.id)) && R().demography.familyShare===60 && R().demography.openness===35')
        assert page.locator("#demo-partner").input_value()=="CHN"
        assert page.locator("#demo-metric").input_value()=="fertility"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        print("Age pyramid, demographic policy controls, migration partner, chart and stable live DOM verified")
        page.locator(".region-tabs [data-page=politics]").click()
        page.wait_for_selector("#security-partner")
        assert page.locator("[data-politics^=group-satisfaction-]").count()==5
        assert page.locator("[data-politics^=seat-]").count()==5
        assert page.evaluate('Array.from(document.querySelectorAll(".domestic-table .table-wrap")).every(e=>e.scrollWidth<=e.clientWidth+1)')
        assert page.locator("#political-course").is_disabled()
        page.select_option("#political-mode","manual")
        assert not page.locator("#political-course").is_disabled()
        page.select_option("#political-course","green")
        page.select_option("#institution-reform","checks")
        page.evaluate('window._politicalNodes=[document.getElementById("political-course"),document.getElementById("institution-reform"),document.querySelector("[data-politics=ruleLaw]")]')
        assert page.locator('[data-politics="profile"]').inner_text()=="Nachhaltigkeit & Zukunft"
        page.locator("details.decision-detail summary").click()
        page.locator("#year-btn").evaluate("e=>e.click()")
        assert page.evaluate('_politicalNodes[0]===document.getElementById("political-course") && _politicalNodes[1]===document.getElementById("institution-reform") && _politicalNodes[2]===document.querySelector("[data-politics=ruleLaw]")')
        assert page.locator("#political-course").input_value()=="green"
        assert page.locator("#institution-reform").input_value()=="checks"
        assert page.locator("details.decision-detail").evaluate("e=>e.open")
        assert page.locator('[data-gov="goals"]').inner_text()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        page.select_option("#security-partner","CHN")
        page.locator("#peace-dialogue").click()
        assert page.locator("#peace-dialogue").is_disabled()
        page.locator("#year-btn").evaluate("e=>e.click()")
        assert page.locator("#security-partner").input_value()=="CHN"
        assert not page.locator("#peace-dialogue").is_disabled()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        print("Structure, politics, dialogue, and stable live controls verified")
        page.locator(".region-tabs [data-page=geo]").click()
        page.select_option("#region-select","EUR")
        page.select_option("#geo-partner","UKR")
        page.locator("#geo-aid").evaluate("e=>{e.value=0.8;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.select_option("#geo-partner","RUS")
        page.locator("#geo-sanction").evaluate("e=>{e.value=75;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.evaluate('window._geoNodes=[document.getElementById("geo-partner"),document.getElementById("geo-sanction"),document.querySelector("[data-geo=trust]")]')
        page.locator("#geo-partner").focus()
        page.locator("#year-btn").evaluate("e=>e.click()")
        assert page.evaluate('_geoNodes.every(e=>e.isConnected) && document.getElementById("geo-partner").value==="RUS" && document.getElementById("geo-sanction").value==="75"')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        page.select_option("#geo-partner","UKR")
        assert float(page.locator("#geo-aid").input_value())==0.8
        print("Geopolitics partner selection, sanctions, civilian aid, live DOM, and mobile overflow verified")
        page.locator(".region-tabs [data-page=currency]").click()
        page.wait_for_selector("#fx-chart")
        page.select_option("#region-select","EUR")
        page.select_option("#fx-partner","JPN")
        page.select_option("#fx-regime","float")
        page.locator("#fx-rate").evaluate("e=>{e.value=6.5;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        assert page.locator("#fx-rate-mode").input_value()=="manual"
        assert page.evaluate('R().gov.mode==="auto" && R().policy.rate===6.5')
        page.locator("#fx-open").evaluate("e=>{e.value=55;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.locator("#fx-intervention").evaluate("e=>{e.value=1.5;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
        page.evaluate('window._fxNodes=[document.getElementById("fx-partner"),document.getElementById("fx-rate"),document.getElementById("fx-open"),document.getElementById("fx-intervention"),document.querySelector("[data-fx=usdQuote]")]')
        page.locator("#fx-partner").focus()
        page.locator("#year-btn").evaluate("e=>e.click()")
        assert page.evaluate('_fxNodes.every(e=>e.isConnected) && R().policy.rate===6.5 && R().fx.open===55 && R().fx.reserveOrder===1.5 && document.getElementById("fx-partner").value==="JPN"')
        assert page.locator('[data-fx="quote"]').inner_text().endswith("JPY")
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        page.select_option("#fx-regime","peg")
        assert page.locator("#fx-intervention").is_disabled()
        page.locator("#fx-target-adjust").evaluate("e=>{e.value=-5;e.dispatchEvent(new Event('input',{bubbles:true}))}")
        page.locator("#fx-target-apply").click()
        assert page.evaluate('Math.abs(R().fx.target/R().fx.value-.95)<1e-10')
        page.locator("#mobile-nav [data-page=finance]").click()
        assert page.locator('[data-fin="localDebt"]').inner_text().endswith("EUR")
        assert page.locator('[data-fin="debt"]').inner_text().endswith("$")
        page.select_option("#finance-currency","local")
        assert page.locator('[data-fin="debt"]').inner_text().endswith("EUR")
        assert page.locator('[data-fin="interestIncome"]').inner_text().endswith("EUR")
        page.select_option("#finance-currency","usd")
        assert page.locator('[data-fin="debt"]').inner_text().endswith("$")
        print("Currency controls, independent monetary/fiscal settings, rate quotes, live DOM, reserve and finance presentation verified")
        page.locator("#mobile-nav [data-page=overview]").click()
        page.locator("#step-btn").click()
        date = page.locator("#date-label").inner_text()
        page.wait_for_function("navigator.serviceWorker.controller !== null", timeout=15000)
        page.locator("#settings-btn").click()
        page.wait_for_function('document.getElementById("update-status").textContent.includes("neuesten Stand")',timeout=15000)
        subprocess.run(["node","scripts/release.cjs",next_version,"Test-release"],cwd=root,check=True)
        page.locator("#check-update").click()
        page.wait_for_function('(v)=>document.getElementById("update-status").textContent.includes(v)',arg=next_version,timeout=20000)
        assert page.locator("#install-update").is_visible()
        assert page.locator("#update-badge").is_visible()
        # Defer now, then reopen settings and install.
        page.locator("#dialog-content button[data-close]").click()
        assert page.locator("#update-badge").is_visible()
        page.locator("#update-badge").click()
        page.locator("#install-update").click()
        page.wait_for_function('document.querySelector("#world-map") && !document.getElementById("dialog").open',timeout=35000)
        page.locator("#settings-btn").click()
        assert page.locator(".update-version-row strong").inner_text() == "v"+next_version
        assert page.locator("#date-label").inner_text() == date
        page.locator("#dialog-content button[data-close]").click()
        context.set_offline(True)
        page.reload()
        page.wait_for_selector("#world-map")
        assert page.locator("#date-label").inner_text() == date
        assert not errors, errors
        print("Update detection, deferral, installation, saved simulation date, and offline reload verified")
        import gzip
        legacy=gzip.decompress((root/"tests/fixtures/v1.6-save.json.gz").read_bytes()).decode()
        migrated=browser.new_context(viewport={"width":393,"height":852},is_mobile=True,has_touch=True)
        mpage=migrated.new_page()
        mpage.goto(f"http://127.0.0.1:{port}/")
        mpage.wait_for_selector("#world-map")
        mpage.evaluate("""async raw=>{await saveQueue;await new Promise((res,rej)=>{const tx=storage.transaction("save","readwrite");tx.objectStore("save").put(raw,"world");tx.oncomplete=res;tx.onerror=rej})}""",legacy)
        mpage.reload()
        mpage.wait_for_selector("#world-map")
        assert mpage.evaluate('A().q===4 && A().regions.length===19 && A().currency.startQ===4 && A().regions.find(r=>r.id==="EUR").policy.tax===29')
        mpage.locator("#settings-btn").click()
        assert mpage.locator("#export-backup").is_visible()
        print("Real v1.6 save migrated on app startup with original export available")
        migrated.close()
        legacy17=gzip.decompress((root/"tests/fixtures/v1.7-save.json.gz").read_bytes()).decode()
        old17=browser.new_context(viewport={"width":393,"height":852},is_mobile=True,has_touch=True)
        p17=old17.new_page()
        p17.goto(f"http://127.0.0.1:{port}/")
        p17.wait_for_selector("#world-map")
        p17.evaluate("""async raw=>{await saveQueue;await new Promise((res,rej)=>{const tx=storage.transaction("save","readwrite");tx.objectStore("save").put(raw,"world");tx.oncomplete=res;tx.onerror=rej})}""",legacy17)
        p17.reload()
        p17.wait_for_selector("#world-map")
        assert p17.evaluate('A().currency.startQ===4 && A().q===4 && R().policy.tax===29 && R().fx.value===1')
        p17.locator("#settings-btn").click()
        assert p17.locator("#export-backup").is_visible()
        assert p17.evaluate('(raw)=>backupRaw===raw',legacy17)
        print("Authentic v1.7 save migrated without losing policy; original backup available")
        old17.close()
        legacy18=gzip.decompress((root/"tests/fixtures/v1.8-save.json.gz").read_bytes()).decode()
        old18=browser.new_context(viewport={"width":393,"height":852},is_mobile=True,has_touch=True)
        p18=old18.new_page()
        p18.goto(f"http://127.0.0.1:{port}/")
        p18.wait_for_selector("#world-map")
        p18.evaluate("""async raw=>{await saveQueue;await new Promise((res,rej)=>{const tx=storage.transaction("save","readwrite");tx.objectStore("save").put(raw,"world");tx.oncomplete=res;tx.onerror=rej})}""",legacy18)
        p18.reload()
        p18.wait_for_selector("#world-map")
        assert p18.evaluate('A().demography.startQ===4 && A().q===4 && R().policy.tax===29 && R().demography.female.length===401')
        assert p18.evaluate('(raw)=>{const old=JSON.parse(raw).scenarios[0];return A().regions.every(r=>{const b=old.regions.find(x=>x.id===r.id);return r.pop===b.pop&&r.gdp===b.gdp&&JSON.stringify(r.structure.age)===JSON.stringify(b.structure.age)&&JSON.stringify(r.fx)===JSON.stringify(b.fx)})}',legacy18)
        p18.locator("#settings-btn").click()
        assert p18.locator("#export-backup19").is_visible()
        assert p18.evaluate('(raw)=>backup19Raw===raw',legacy18)
        print("Authentic v1.8 save migrated with identical population, age groups, GDP, FX and downloadable backup")
        old18.close()
        browser.close()

if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp) / "app"
        shutil.copytree(ROOT, root, ignore=shutil.ignore_patterns(".git","__pycache__"))
        server = ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=str(root)))
        thread = threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            run(root,server.server_address[1])
        finally:
            server.shutdown()
            server.server_close()
