"""End-to-end test of the five V1 scenarios plus access control and layout checks.

Run against an EMPTY database (it creates accounts and publishes test prices):
  pip install playwright && playwright install chromium
  python tests/e2e.py http://localhost:3000 <admin-mobile> <admin-password> [screenshot-dir]
"""
import datetime, json, os, re, sys
from playwright.sync_api import sync_playwright, expect

BASE, ADMIN_MOBILE, ADMIN_PASSWORD = sys.argv[1:4]
SHOTS = sys.argv[4] if len(sys.argv) > 4 else None
HARVEST = (datetime.date.today() + datetime.timedelta(days=7)).isoformat()
results, console = [], []
expect.set_options(timeout=25000)

def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"  -> {detail}"))

def watch(page, who):
    page.on("pageerror", lambda e: console.append(f"{who}: {e}"))
    page.on("console", lambda m: console.append(f"{who} {page.url}: {m.text}")
            if m.type in ("error", "warning") and "Failed to load resource" not in m.text else None)

def shot(page, name, full=True):
    if SHOTS:
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(SHOTS, name + ".png"), full_page=full)

def overflow(page):
    return page.evaluate("document.documentElement.scrollWidth - window.innerWidth")

def call(ctx, method, path, data=None, headers=None):
    return ctx.request.fetch(BASE + "/api/" + path, method=method,
        data=json.dumps(data) if data is not None else None,
        headers={"content-type": "application/json", "origin": BASE, **(headers or {})})

with sync_playwright() as p:
    browser = p.chromium.launch()
    phone = dict(viewport={"width": 360, "height": 780}, is_mobile=True, has_touch=True, timezone_id="Asia/Kolkata")
    fctx, actx = browser.new_context(**phone), browser.new_context(viewport={"width": 1366, "height": 850}, timezone_id="Asia/Kolkata")
    f, a = fctx.new_page(), actx.new_page()
    watch(f, "farmer"); watch(a, "admin")

    # ---- Scenario 1: farmer registration ----
    f.goto(BASE); f.wait_for_url("**/login")
    shot(f, "01-login")
    f.get_by_role("link", name="Create account").click()
    f.get_by_role("button", name="Create account").click()
    expect(f.get_by_text("Mobile number is required").or_(f.get_by_text("Enter a valid 10-digit mobile number"))).to_be_visible()
    check("S1 empty registration is rejected with field messages", True)
    for label, value in [("Farmer full name", "Ravi Kumar"), ("Mobile number", "9876543210"), ("Email address", "ravi@example.com"),
                         ("Password", "prawn1234"), ("Confirm password", "prawn1234"), ("Village", "Mogallu"),
                         ("Full address", "D.No 4-12, Main Road, Mogallu 534237")]:
        f.get_by_label(label, exact=True).fill(value)
    f.get_by_label("District", exact=True).select_option("West Godavari")
    f.get_by_label("Mandal", exact=True).select_option("Palakoderu")
    f.get_by_role("button", name="Create account").click()
    f.wait_for_url("**/home*")
    expect(f.get_by_text("Welcome, Ravi Kumar")).to_be_visible()
    expect(f.get_by_text("Today's prices are not available yet. Please check again later.")).to_be_visible()
    check("S1 register -> dashboard, with 'no prices yet' state", True)
    fctx.clear_cookies(); f.goto(BASE + "/home"); f.wait_for_url("**/login")
    f.get_by_label("Mobile number").fill("9876543210"); f.get_by_label("Password", exact=True).fill("prawn1234")
    f.get_by_role("button", name="Login").click(); f.wait_for_url("**/home")
    check("S1 sign in again", True)

    # ---- Scenario 2: price update ----
    a.goto(BASE + "/admin"); a.wait_for_url("**/admin/login")
    a.get_by_label("Mobile number").fill(ADMIN_MOBILE); a.get_by_label("Password", exact=True).fill(ADMIN_PASSWORD)
    a.get_by_role("button", name="Login").click(); a.wait_for_url(BASE + "/admin")
    check("S2 admin sign in", True)
    a.get_by_role("link", name="Price Management").click()
    a.get_by_role("link", name="Update Prices").click()
    prices = {30: 550, 40: 480, 50: 420, 60: 380, 70: 340, 80: 310, 90: 285, 100: 260}
    box = lambda c: a.get_by_role("spinbutton", name=f"New price for {c} Count")
    for c, v in prices.items(): box(c).fill(str(v))
    a.get_by_role("button", name="Save as Draft").click()
    expect(a.get_by_text("Draft saved")).to_be_visible()
    f.goto(BASE + "/prices"); expect(f.get_by_text("Today's prices are not available yet.")).to_be_visible()
    check("S2 a draft is not visible to farmers", True)
    a.get_by_role("button", name="Publish Prices").click()
    a.get_by_role("button", name="Publish now").click(); a.wait_for_url("**/admin/prices")
    a.get_by_role("link", name="Update Prices").click()
    expect(box(50)).to_have_value("420")
    box(50).fill("435")
    a.get_by_role("button", name="Preview Changes").click()
    expect(a.get_by_role("dialog").get_by_text("₹435")).to_be_visible()
    a.get_by_role("button", name="Close preview").click()
    a.get_by_role("button", name="Publish Prices").click()
    a.get_by_role("button", name="Publish now").click(); a.wait_for_url("**/admin/prices")
    expect(a.get_by_role("row", name=re.compile("50 Count.*₹435.*₹420"))).to_be_visible()
    check("S2 publish new 50 Count price; previous price kept", True)
    f.goto(BASE + "/prices")
    expect(f.get_by_text("₹435").filter(visible=True).first).to_be_visible()
    expect(f.get_by_text("(was ₹420)").filter(visible=True).first).to_be_visible()
    check("S2 farmer sees updated price and real trend", True)
    shot(f, "03-prices")
    check("S2 prices page fits a 360px phone", overflow(f) <= 0, overflow(f))
    f.goto(BASE + "/notifications")
    expect(f.get_by_text("Today's Prawn Prices Updated").first).to_be_visible()
    check("S2 farmer received price notification", True)

    # ---- Scenario 3: selling request ----
    f.goto(BASE + "/home")
    expect(f.get_by_text("₹435").filter(visible=True).first).to_be_visible()
    shot(f, "02-home")
    check("S3 home fits a 360px phone", overflow(f) <= 0, overflow(f))
    a.goto(BASE + "/admin/requests")
    expect(a.get_by_text("No selling requests yet.")).to_be_visible()
    f.get_by_role("link", name="Sell Your Prawns").click()
    for t in ["Ravi Kumar", "9876543210", "D.No 4-12, Main Road, Mogallu 534237", "Palakoderu", "West Godavari"]:
        expect(f.get_by_role("main").get_by_text(t, exact=True)).to_be_visible()
    check("S3 farmer details load automatically", True)
    f.get_by_role("button", name="Submit Selling Request").click()
    expect(f.get_by_text("Select a prawn count")).to_be_visible()
    check("S3 required fields validated", True)
    f.get_by_label("Prawn count").select_option("50")
    f.get_by_label("Approximate available quantity (KG)").fill("2000")
    f.get_by_label("Expected harvesting date").fill(HARVEST)
    f.get_by_label("Additional message").fill("Ready for procurement. Please contact me.")
    shot(f, "04-sell")
    f.get_by_role("button", name="Submit Selling Request").click()
    f.get_by_role("button", name="Yes, submit").click()
    expect(f.get_by_text("Your selling request has been submitted successfully!")).to_be_visible()
    number = f.get_by_test_id("request-number").inner_text()
    check("S3 submitted with request ID " + number, bool(re.match(r"AO-\d{6}-\d{4}", number)), number)
    shot(f, "05-success")
    # Admin page was already open: no reload.
    expect(a.get_by_role("cell", name=number)).to_be_visible()
    check("S3 appears on the already-open admin page without reload", True)
    expect(a.get_by_test_id("new-badge")).to_have_text("1")
    shot(a, "07-admin-requests", False)
    a.get_by_role("link", name="View Details").click()
    a.wait_for_url("**/admin/requests/*")
    expect(a.get_by_role("heading", name="Farmer Information")).to_be_visible()
    for t in ["Ravi Kumar", "D.No 4-12, Main Road, Mogallu 534237", "Mogallu", "West Godavari", "50 Count", "2,000 KG", "Ready for procurement. Please contact me."]:
        expect(a.get_by_role("main").get_by_text(t, exact=True).filter(visible=True).first).to_be_visible()
    expect(a.get_by_role("link", name="Contact Farmer: 9876543210")).to_be_visible()
    check("S3 admin sees full contact and prawn details", True)

    # ---- Scenario 4: status change ----
    a.get_by_label("Visible to admins only").fill("SECRET-REMARK call after 5pm")
    a.get_by_role("button", name="Save remarks").click(); expect(a.get_by_text("Remarks saved")).to_be_visible()
    a.get_by_role("button", name="Mark as Contacted").click()
    a.get_by_label("Message to the farmer").fill("We will visit on Friday morning.")
    a.get_by_role("button", name="Save update").click()
    expect(a.get_by_text("Status updated and farmer notified")).to_be_visible()
    shot(a, "08-admin-request-detail")
    f.goto(BASE + "/notifications")
    expect(f.get_by_text(f"Request {number}: Contacted")).to_be_visible()
    f.get_by_text(f"Request {number}: Contacted").click()
    expect(f.get_by_text("We will visit on Friday morning.")).to_be_visible()
    f.get_by_role("link", name="View request").click()
    expect(f.get_by_text("Contacted").first).to_be_visible()
    check("S4 farmer notified and sees latest status", True)
    shot(f, "06-request-detail")
    f.goto(BASE + "/requests"); expect(f.get_by_text("Contacted")).to_be_visible()
    check("S4 My Requests shows Contacted", True)
    rid = call(fctx, "GET", "farmer/requests").json()["items"][0]["id"]
    detail = call(fctx, "GET", f"farmer/requests/{rid}").text()
    check("Security: internal remarks never sent to farmer", "SECRET-REMARK" not in detail)

    # ---- Scenario 5: announcement ----
    a.goto(BASE + "/admin/announcements")
    a.get_by_label("Title").fill("Now accepting new selling requests")
    body = "Aqua Origin is accepting new selling requests this week. " * 4 + "END-OF-MESSAGE"
    a.get_by_label("Description").fill(body)
    a.get_by_role("button", name="Publish now").click()
    a.get_by_role("button", name="Publish", exact=True).click()
    expect(a.get_by_text("Announcement published")).to_be_visible()
    f.goto(BASE + "/home")
    expect(f.get_by_text("Now accepting new selling requests")).to_be_visible()
    expect(f.get_by_test_id("unread")).to_be_visible()
    f.get_by_role("link", name="Read more").click()
    expect(f.get_by_text("END-OF-MESSAGE")).to_be_visible()
    check("S5 farmers receive and read the announcement", True)
    a.reload(); expect(a.get_by_text("Delivered 1, read 1").first).to_be_visible()
    check("S5 delivery/read counts shown to admin", True)

    # ---- Access control ----
    other = browser.new_context()
    reg = dict(name="=HYPERLINK(evil)", mobile="9123456780", email="other@example.com", password="prawn1234", confirmPassword="prawn1234",
               village="Undi", mandal="Undi", district="West Godavari", state="Andhra Pradesh", address="Near temple, Undi")
    check("second farmer registers", call(other, "POST", "auth/register", reg).status == 200)
    check("duplicate mobile rejected", call(other, "POST", "auth/register", reg).status == 409)
    check("farmer cannot read another farmer's request", call(other, "GET", f"farmer/requests/{rid}").status == 404)
    check("farmer cannot cancel another farmer's request", call(other, "POST", f"farmer/requests/{rid}/cancel").status == 404)
    for path in ["admin/requests", f"admin/requests/{rid}", "admin/farmers", "admin/dashboard", "admin/reports/export", "admin/settings"]:
        check(f"farmer blocked from {path}", call(other, "GET", path).status == 401)
    check("farmer cannot publish prices", call(other, "POST", "admin/prices/publish", {"prices": [], "notify": False}).status == 401)
    other.new_page().goto(BASE + "/admin/requests")
    check("farmer redirected from admin pages", "/admin/login" in other.pages[0].url, other.pages[0].url)
    anon = browser.new_context()
    check("anonymous blocked", call(anon, "GET", "farmer/prices").status == 401)
    check("cross-site POST blocked", call(actx, "POST", "admin/counts", {"count": 55}, {"origin": "https://evil.example"}).status == 403)

    spoof = dict(prawnCount=40, quantityKg=500, harvestDate=HARVEST, clientKey="spoof-key-0001",
                 farmer_id=1, farmer_name_snapshot="Hacker", farmer_phone_snapshot="9000000001")
    one, two = call(other, "POST", "farmer/requests", spoof).json(), call(other, "POST", "farmer/requests", spoof).json()
    check("retried submit does not create a duplicate", one["id"] == two["id"])
    d = call(actx, "GET", f"admin/requests/{one['id']}").json()
    check("server ignores contact details sent by the browser", d["farmer_phone_snapshot"] == "9123456780" and d["farmer_name_snapshot"] != "Hacker")
    check("past harvest date rejected", call(other, "POST", "farmer/requests", {**spoof, "clientKey": "past-key-0001", "harvestDate": "2020-01-01"}).status == 400)
    check("negative quantity rejected", call(other, "POST", "farmer/requests", {**spoof, "clientKey": "neg-key-00001", "quantityKg": -5}).status == 400)

    # Cancellation rule is enforced on the server.
    check("accept request", call(actx, "POST", f"admin/requests/{rid}/status", {"status": "accepted"}).status == 200)
    check("cannot cancel once accepted", call(fctx, "POST", f"farmer/requests/{rid}/cancel").status == 409)
    check("invalid status jump rejected", call(actx, "POST", f"admin/requests/{rid}/status", {"status": "submitted"}).status == 409)
    check("can cancel while submitted", call(other, "POST", f"farmer/requests/{one['id']}/cancel").status == 200)

    # Profile change does not rewrite old requests.
    prof = dict(name="Ravi K", village="Penumantra", mandal="Penumantra", district="West Godavari", state="Andhra Pradesh", address="New house, Penumantra")
    check("profile update", call(fctx, "PUT", "farmer/profile", prof).status == 200)
    old = call(actx, "GET", f"admin/requests/{rid}").json()
    check("old request keeps original details", old["farmer_village_snapshot"] == "Mogallu" and old["farmer_name_snapshot"] == "Ravi Kumar")

    # Limited admin.
    check("create limited admin", call(actx, "POST", "admin/settings/admins",
          dict(name="Price Clerk", mobile="9000000002", password="clerk1234", role="admin", permissions=["prices"])).status == 200)
    clerk = browser.new_context()
    check("clerk signs in", call(clerk, "POST", "auth/admin-login", {"mobile": "9000000002", "password": "clerk1234"}).status == 200)
    check("clerk can read prices", call(clerk, "GET", "admin/prices").status == 200)
    for path in ["admin/requests", "admin/farmers", "admin/notifications", "admin/reports"]:
        check(f"clerk blocked from {path}", call(clerk, "GET", path).status == 403)
    dash = call(clerk, "GET", "admin/dashboard").json()
    check("clerk dashboard hides farmer data", dash["recentRequests"] is None and dash["recentFarmers"] is None and "9876543210" not in json.dumps(dash))
    check("clerk cannot manage admins", call(clerk, "PATCH", "admin/settings/admins/1", {"active": False}).status == 403)

    csv = call(actx, "GET", "admin/reports/export").text()
    check("CSV export contains requests", number in csv and "9876543210" in csv)
    check("CSV formula injection neutralised", "\"'=HYPERLINK(evil)\"" in csv)

    farmers = call(actx, "GET", "admin/farmers?search=9876").json()
    check("farmer search by mobile", farmers["total"] == 1)
    fid = farmers["items"][0]["id"]
    call(actx, "POST", f"admin/farmers/{fid}/active", {"active": False})
    check("deactivated farmer is signed out", call(fctx, "GET", "farmer/me").status == 401)
    r = call(fctx, "POST", "auth/login", {"mobile": "9876543210", "password": "prawn1234"})
    check("deactivated farmer cannot sign in", r.status == 403, r.status)
    call(actx, "POST", f"admin/farmers/{fid}/active", {"active": True})
    codes = [call(anon, "POST", "auth/login", {"mobile": "9888888888", "password": "wrong"}).status for _ in range(10)]
    check("repeated wrong passwords are throttled", codes[-1] == 429, codes)

    # ---- Every page renders, desktop and phone, without sideways scrolling ----
    call(fctx, "POST", "auth/login", {"mobile": "9876543210", "password": "prawn1234"})
    for path in ["/home", "/prices", "/notifications", "/sell", "/requests", f"/requests/{rid}", "/profile"]:
        f.goto(BASE + path); f.wait_for_load_state("networkidle")
        check(f"phone {path}", overflow(f) <= 0 and f.get_by_role("status", name="Loading").count() == 0, overflow(f))
        if path == "/profile": shot(f, "09-profile")
    admin_pages = {"/admin": "10-admin-dashboard", "/admin/farmers": "11-admin-farmers", f"/admin/farmers/{fid}": None,
                   "/admin/prices": "12-admin-prices", "/admin/prices/update": None, "/admin/requests": None,
                   f"/admin/requests/{rid}": None, "/admin/announcements": None, "/admin/reports": "13-admin-reports", "/admin/settings": "14-admin-settings",
                   "/admin/markets": "16-admin-markets", "/admin/calls": "17-admin-calls", "/admin/content": "18-admin-content", "/admin/weather": "19-admin-weather", "/admin/languages": "20-admin-languages"}
    for width, tag in [(1366, "desktop"), (820, "tablet"), (390, "phone")]:
        a.set_viewport_size({"width": width, "height": 850})
        for path, name in admin_pages.items():
            a.goto(BASE + path); a.wait_for_load_state("networkidle")
            check(f"{tag} {path}", overflow(a) <= 0 and a.get_by_role("status", name="Loading").count() == 0, overflow(a))
            if name and tag == "desktop": shot(a, name)
            if path == "/admin" and tag == "phone": shot(a, "15-admin-phone", False)
    browser.close()

unexpected = [c for c in console]
check("no browser console errors or warnings", not unexpected, "\n".join(unexpected[:10]))
print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
