"""API checks for the mobile login and farm features.
Start the server on an empty test database first:
  PGLITE_DIR=/tmp/ao-test ADMIN_MOBILE=9000000000 ADMIN_PASSWORD=Admin12345 npm start -- -p 3100
Then: python tests/farm_api.py http://localhost:3100
"""
import json, sys, urllib.request as u, urllib.error as ue
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"
fails = 0
def call(method, path, data=None, headers=None):
    h = {"content-type": "application/json", **(headers or {})}
    r = u.Request(f"{BASE}/api/{path}", method=method, headers=h, data=json.dumps(data).encode() if data is not None else None)
    try:
        with u.urlopen(r) as res: return res.status, json.loads(res.read() or b"{}"), res.headers
    except ue.HTTPError as e: return e.code, json.loads(e.read() or b"{}"), e.headers
def check(name, ok):
    global fails; fails += not ok; print(("PASS " if ok else "FAIL ") + name)

M = {"x-aqua-client": "mobile"}
def register(mobile, name):
    return call("POST", "auth/register", {"name": name, "mobile": mobile, "email": f"{mobile}@example.com", "password": "Farmer123", "confirmPassword": "Farmer123", "village": "Undi", "mandal": "Undi", "district": "West Godavari", "state": "Andhra Pradesh", "address": "1-2 Main road"}, M)
s, a, _ = register("9876500001", "Farmer One"); check("mobile register returns a token", s == 200 and "token" in a)
s, b, _ = register("9876500002", "Farmer Two")
A = {**M, "authorization": "Bearer " + a["token"]}; B = {**M, "authorization": "Bearer " + b["token"]}
s, d, _ = call("POST", "auth/login", {"mobile": "9876500001", "password": "Farmer123"}, {"origin": BASE, **M}); check("a browser never gets the token", s == 200 and "token" not in d)
check("bearer token opens farmer API", call("GET", "farmer/me", headers=A)[0] == 200)
check("bad token rejected", call("GET", "farmer/me", headers={"authorization": "Bearer nope"})[0] == 401)
for path in ["admin/calls", "admin/content", "admin/markets", "admin/farmers"]:
    check(f"farmer token cannot read {path}", call("GET", path, headers=A)[0] == 401)
check("farmer token cannot write content", call("PUT", "admin/content/advice", {"data": [{"title": "x", "text": "y"}]}, A)[0] == 401)

s, _, h = call("POST", "auth/admin-login", {"mobile": "9000000000", "password": "Admin12345"}, M)
check("admin login never returns a token", s == 200 and "token" not in _)
AD = {"cookie": h["set-cookie"].split(";")[0]}

s, d, _ = call("GET", "farmer/farm", headers=A)
check("no market rates or articles are seeded", s == 200 and d["markets"] == [] and d["articles"] == [] and len(d["content"]["advice"]) == 6)
check("admin publishes market rates", call("PUT", "admin/markets", {"species": "vannamei", "rates": [{"market": "Nellore", "count": 50, "price": 430}]}, AD)[0] == 200)
check("invalid rate rejected", call("PUT", "admin/markets", {"species": "vannamei", "rates": [{"market": "Nellore", "count": 50, "price": -1}]}, AD)[0] == 400)
check("unknown count rejected", call("PUT", "admin/markets", {"species": "tiger", "rates": [{"market": "Nellore", "count": 90, "price": 10}]}, AD)[0] == 400)
check("draft article saved", call("POST", "admin/articles", {"title": "Draft one", "category": "Harvest", "body": "Not yet for farmers.", "publish": False}, AD)[0] == 200)
check("published article saved", call("POST", "admin/articles", {"title": "Live one", "category": "Harvest", "body": "Plan the harvest early.", "publish": True}, AD)[0] == 200)
check("content saved", call("PUT", "admin/content/pondAdvice", {"data": {"note": "Test water today."}}, AD)[0] == 200)
check("unknown content key rejected", call("PUT", "admin/content/__proto__", {"data": {}}, AD)[0] == 404)
d = call("GET", "farmer/farm", headers=A)[1]
check("farmer sees rate, only published article, new advice", d["markets"][0]["price"] == 430 and [x["title"] for x in d["articles"]] == ["Live one"] and d["content"]["pondAdvice"]["note"] == "Test water today.")

check("farmer requests a call", call("POST", "farmer/calls", {"topic": "Transport", "slot": "Morning", "question": "Need a vehicle", "farmer_id": 999}, A)[0] == 200)
check("invalid topic rejected", call("POST", "farmer/calls", {"topic": "Other", "slot": "Morning"}, A)[0] == 400)
check("other farmer sees no calls", call("GET", "farmer/calls", headers=B)[1]["items"] == [])
check("add consultant", call("POST", "admin/consultants", {"name": "Test Person", "mobile": "9876500009"}, AD)[0] == 200)
d = call("GET", "admin/calls", headers=AD)[1]; k = d["calls"][0]; c = d["consultants"][0]
check("admin sees full farmer details", k["name"] == "Farmer One" and k["mobile"] == "9876500001" and k["village"] == "Undi")
check("cannot complete without consultant", call("PUT", f"admin/calls/{k['id']}", {"status": "completed", "consultantId": None, "notes": ""}, AD)[0] == 400)
check("assign consultant", call("PUT", f"admin/calls/{k['id']}", {"status": "assigned", "consultantId": c["id"], "notes": "private note"}, AD)[0] == 200)
mine = call("GET", "farmer/calls", headers=A)[1]["items"][0]
check("farmer sees status but not admin notes", mine["status"] == "assigned" and "admin_notes" not in mine)
check("farmer is notified", any(n["title"] == "Consultant assigned" for n in call("GET", "farmer/notifications", headers=A)[1]["items"]))
check("dealer message publishes", call("POST", "admin/notifications", {"title": "Buying 50 count", "body": "Vehicle slots open.", "category": "dealer", "audience": "all", "publish": True}, AD)[0] == 200)
check("cross-site admin post blocked", call("POST", "admin/consultants", {"name": "Evil", "mobile": "9876500008"}, {**AD, "origin": "http://evil.example"})[0] == 403)

check("price history empty before publishing", call("GET", "farmer/price-history", headers=A)[1]["items"] == [])
counts = call("GET", "admin/prices", headers=AD)[1]
moon = {"amavasya": "Watch trays.", "pournami": "Keep aeration.", "amavasyaDate": "2026-12-09", "pournamiDate": ""}
check("moon dates saved", call("PUT", "admin/content/moon", {"data": moon}, AD)[0] == 200)
check("bad moon date rejected", call("PUT", "admin/content/moon", {"data": {**moon, "amavasyaDate": "2026-02-31"}}, AD)[0] == 400)
check("daily advice saved", call("PUT", "admin/content/pondAdvice", {"data": {"note": "", "days": [{"date": "2026-12-09", "text": "Check oxygen."}]}}, AD)[0] == 200)
check("too many advice days rejected", call("PUT", "admin/content/pondAdvice", {"data": {"days": [{"date": "2026-12-09", "text": "x"}] * 8}}, AD)[0] == 400)
f = call("GET", "farmer/farm", headers=A)[1]["content"]
check("farmer sees moon date and daily advice", f["moon"]["amavasyaDate"] == "2026-12-09" and f["pondAdvice"]["days"][0]["text"] == "Check oxygen.")
check("wording checks saved", call("PUT", "admin/content/checked_te", {"data": ["Home"]}, AD)[0] == 200)
check("banner announcement publishes", call("POST", "admin/notifications", {"title": "Holiday notice", "body": "Closed on Sunday.", "category": "general", "audience": "all", "publish": True, "banner": True}, AD)[0] == 200)
check("farmer home marks the banner", any(n["banner"] for n in call("GET", "farmer/home", headers=A)[1]["announcements"] if n["title"] == "Holiday notice"))
check("farmer cannot write content", call("PUT", "admin/content/moon", {"data": moon}, A)[0] in (401, 403))
check("farmer cannot read admin reports", call("GET", "admin/reports", headers=A)[0] in (401, 403))
r = call("GET", "admin/reports", headers=AD)[1]
check("report has calls by topic and content counts", r["callsByTopic"][0]["calls"] == 1 and r["guide"]["answers"] > 0)
check("admin/me counts open calls", "openCalls" in call("GET", "admin/me", headers=AD)[1])
check("mobile logout", call("POST", "auth/logout", None, A)[0] == 200)
check("token dead after logout", call("GET", "farmer/me", headers=A)[0] == 401)
print("failures:", fails); sys.exit(1 if fails else 0)
