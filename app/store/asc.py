# App Store Connect helper for the Step by Draw listing (14 Dec 2026). Run by .github/workflows/store.yml.
# MODE=dump prints what is filled in now. MODE=apply fills in the listing from listing.json (no submit).
# MODE=submit also sends the version for review.
import os, sys, json, time, hashlib, urllib.request, urllib.error, jwt
KID, ISS = os.environ["KID"], os.environ["ISS"]
KEY = open(os.path.expanduser(f"~/AuthKey_{KID}.p8")).read()
APP = "6847079569"
MODE = os.environ.get("MODE", "dump")
def tok():
    return jwt.encode({"iss": ISS, "iat": int(time.time()), "exp": int(time.time()) + 900, "aud": "appstoreconnect-v1"}, KEY, algorithm="ES256", headers={"kid": KID, "typ": "JWT"})
def api(method, path, body=None, raw=False):
    url = path if path.startswith("http") else "https://api.appstoreconnect.apple.com" + path
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method, headers={"Authorization": "Bearer " + tok(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r) as f:
            t = f.read()
            return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        msg = e.read().decode()[:1500]
        print(f"!! {method} {path} -> {e.code} {msg}")
        if raw: return {"error": e.code, "msg": msg}
        raise
def show(label, obj): print(f"== {label}: " + json.dumps(obj, ensure_ascii=False)[:3000])

app = api("GET", f"/v1/apps/{APP}")["data"]
show("app", app["attributes"])
vers = api("GET", f"/v1/apps/{APP}/appStoreVersions?filter[platform]=IOS")["data"]
for v in vers: show("version " + v["id"], v["attributes"])
ver = [v for v in vers if v["attributes"]["appStoreState"] in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED")]
ver = ver[0] if ver else vers[0]
VID = ver["id"]
locs = api("GET", f"/v1/appStoreVersions/{VID}/appStoreVersionLocalizations")["data"]
for l in locs: show("version loc " + l["id"], l["attributes"])
infos = api("GET", f"/v1/apps/{APP}/appInfos")["data"]
for i in infos: show("appInfo " + i["id"], i["attributes"])
INFO = [i for i in infos if i["attributes"].get("appStoreState") != "READY_FOR_SALE"][0]
ilocs = api("GET", f"/v1/appInfos/{INFO['id']}/appInfoLocalizations")["data"]
for l in ilocs: show("info loc " + l["id"], l["attributes"])
cat = api("GET", f"/v1/appInfos/{INFO['id']}?include=primaryCategory,secondaryCategory", raw=True)
show("categories", (cat.get("data") or {}).get("relationships", {}))
age = api("GET", f"/v1/appInfos/{INFO['id']}/ageRatingDeclaration", raw=True)
show("age", age.get("data", {}).get("attributes") if "data" in age else age)
rd = api("GET", f"/v1/appStoreVersions/{VID}/appStoreReviewDetail", raw=True)
show("review detail", rd.get("data", {}).get("attributes") if isinstance(rd.get("data"), dict) else rd)
b = api("GET", f"/v1/appStoreVersions/{VID}/build", raw=True)
show("version build", (b.get("data") or {}).get("attributes") if isinstance(b, dict) else b)
builds = api("GET", f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=3")["data"]
for x in builds: show("build " + x["id"], {k: x["attributes"].get(k) for k in ("version", "processingState", "uploadedDate", "usesNonExemptEncryption")})
for l in locs:
    for s in api("GET", f"/v1/appStoreVersionLocalizations/{l['id']}/appScreenshotSets")["data"]: show("shot set", s["attributes"])
    for s in api("GET", f"/v1/appStoreVersionLocalizations/{l['id']}/appPreviewSets")["data"]: show("preview set", s["attributes"])
pr = api("GET", f"/v1/apps/{APP}/appPriceSchedule", raw=True); show("price schedule", pr.get("data", pr))
av = api("GET", f"/v1/apps/{APP}/appAvailabilityV2", raw=True); show("availability", (av.get("data") or {}).get("attributes") if isinstance(av.get("data"), dict) else av)
if MODE == "dump": sys.exit(0)
