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

# ------------------------------------------------------------------ apply
L = json.load(open("listing.json"))
def patch(t, i, attrs, rel=None):
    d = {"data": {"type": t, "id": i, "attributes": attrs}}
    if rel: d["data"]["relationships"] = rel
    return api("PATCH", f"/v1/{t}/{i}", d, raw=True)
loc = [l for l in locs if l["attributes"]["locale"] == "en-GB"][0]
print("-> version text", patch("appStoreVersionLocalizations", loc["id"], {k: L[k] for k in ("promotionalText", "description", "supportUrl", "marketingUrl")}).get("error", "ok"))
print("-> copyright", patch("appStoreVersions", VID, {"copyright": L["copyright"]}).get("error", "ok"))
iloc = [l for l in ilocs if l["attributes"]["locale"] == "en-GB"][0]
print("-> privacy url", patch("appInfoLocalizations", iloc["id"], {"privacyPolicyUrl": L["privacyPolicyUrl"]}).get("error", "ok"))
print("-> content rights", patch("apps", APP, {"contentRightsDeclaration": "DOES_NOT_USE_THIRD_PARTY_CONTENT"}).get("error", "ok"))
# age rating: nothing in any category; Kids band 6-8
AGEID = age["data"]["id"]
none = {k: "NONE" for k in ("alcoholTobaccoOrDrugUseOrReferences", "contests", "gamblingSimulated", "gunsOrOtherWeapons", "horrorOrFearThemes", "matureOrSuggestiveThemes", "medicalOrTreatmentInformation", "profanityOrCrudeHumor", "sexualContentGraphicAndNudity", "sexualContentOrNudity", "violenceCartoonOrFantasy", "violenceRealistic", "violenceRealisticProlongedGraphicOrSadistic")}
falses = {k: False for k in ("advertising", "gambling", "lootBox", "messagingAndChat", "parentalControls", "ageAssurance", "socialMedia", "unrestrictedWebAccess", "userGeneratedContent", "healthOrWellnessTopics", "datingAndRelationships", "sharedLocation", "socialMediaAgeRestricted")}
attrs = dict(none, **falses, kidsAgeBand="SIX_TO_EIGHT")
r = patch("ageRatingDeclarations", AGEID, attrs)
if "error" in r:   # drop any field this API version doesn't know, one at a time
    for k in list(attrs):
        if k in r["msg"]: attrs.pop(k)
    r = patch("ageRatingDeclarations", AGEID, attrs)
print("-> age rating", r.get("error", "ok"))
# review details
rdv = dict(L["contact"], notes=L["reviewNotes"], demoAccountRequired=False)
if isinstance(rd.get("data"), dict) and rd["data"].get("id"):
    print("-> review detail", patch("appStoreReviewDetails", rd["data"]["id"], rdv).get("error", "ok"))
else:
    print("-> review detail", api("POST", "/v1/appStoreReviewDetails", {"data": {"type": "appStoreReviewDetails", "attributes": rdv, "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": VID}}}}}, raw=True).get("error", "ok"))
# newest processed build
BUILD = os.environ.get("BUILD")
ok = [x for x in builds if x["attributes"]["processingState"] == "VALID" and (not BUILD or x["attributes"]["version"] == BUILD)]
if ok:
    print("-> build", ok[0]["attributes"]["version"], api("PATCH", f"/v1/appStoreVersions/{VID}/relationships/build", {"data": {"type": "builds", "id": ok[0]["id"]}}, raw=True).get("error", "ok"))
# price: free, base territory UK
pts = api("GET", f"/v1/apps/{APP}/appPricePoints?filter[territory]=GBR&limit=200")["data"]
free = [p for p in pts if float(p["attributes"]["customerPrice"]) == 0][0]
r = api("POST", "/v1/appPriceSchedules", {"data": {"type": "appPriceSchedules", "relationships": {"app": {"data": {"type": "apps", "id": APP}}, "baseTerritory": {"data": {"type": "territories", "id": "GBR"}}, "manualPrices": {"data": [{"type": "appPrices", "id": "${p0}"}]}}},
    "included": [{"type": "appPrices", "id": "${p0}", "attributes": {"startDate": None}, "relationships": {"appPricePoint": {"data": {"type": "appPricePoints", "id": free["id"]}}}}]}, raw=True)
print("-> price free", r.get("error", "ok"))
# countries: everywhere except the 27 EU countries
terr = [t["id"] for t in api("GET", "/v1/territories?limit=200")["data"]]
inc, rel = [], []
for n, t in enumerate(terr):
    lid = "${t%d}" % n
    rel.append({"type": "territoryAvailabilities", "id": lid})
    inc.append({"type": "territoryAvailabilities", "id": lid, "attributes": {"available": t not in L["eu"]}, "relationships": {"territory": {"data": {"type": "territories", "id": t}}}})
r = api("POST", "/v2/appAvailabilities", {"data": {"type": "appAvailabilities", "attributes": {"availableInNewTerritories": False}, "relationships": {"app": {"data": {"type": "apps", "id": APP}}, "territoryAvailabilities": {"data": rel}}}, "included": inc}, raw=True)
print("-> countries", len(terr), "of which EU off", len([t for t in terr if t in L["eu"]]), r.get("error", "ok"))
if r.get("error") == 409:   # already set up: change the ones that differ
    avid = api("GET", f"/v1/apps/{APP}/appAvailabilityV2")["data"]["id"]
    url = f"/v2/appAvailabilities/{avid}/territoryAvailabilities?include=territory&limit=200"
    while url:
        page = api("GET", url)
        for ta in page["data"]:
            tid = ta["relationships"]["territory"]["data"]["id"]; want = tid not in L["eu"]
            if ta["attributes"].get("available") != want:
                print("   ", tid, "->", want, api("PATCH", f"/v1/territoryAvailabilities/{ta['id']}", {"data": {"type": "territoryAvailabilities", "id": ta["id"], "attributes": {"available": want}}}, raw=True).get("error", "ok"))
        url = page.get("links", {}).get("next")
# screenshots and preview (6.7-inch iPhone): replace whatever is there
SKIP = os.environ.get("SKIP_MEDIA") == "1"
def upload(kind, setid, path, mime=None):
    data = open(path, "rb").read()
    attrs = {"fileName": os.path.basename(path), "fileSize": len(data)}
    if mime: attrs["mimeType"] = mime
    t = "appScreenshots" if kind == "shot" else "appPreviews"
    setrel = "appScreenshotSet" if kind == "shot" else "appPreviewSet"
    setty = "appScreenshotSets" if kind == "shot" else "appPreviewSets"
    a = api("POST", f"/v1/{t}", {"data": {"type": t, "attributes": attrs, "relationships": {setrel: {"data": {"type": setty, "id": setid}}}}})["data"]
    for op in a["attributes"]["uploadOperations"]:
        chunk = data[op["offset"]: op["offset"] + op["length"]]
        req = urllib.request.Request(op["url"], data=chunk, method=op["method"], headers={h["name"]: h["value"] for h in op["requestHeaders"]})
        urllib.request.urlopen(req).read()
    api("PATCH", f"/v1/{t}/{a['id']}", {"data": {"type": t, "id": a["id"], "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
    return a["id"]
if not SKIP:
  sets = api("GET", f"/v1/appStoreVersionLocalizations/{loc['id']}/appScreenshotSets")["data"]
  for s in sets:
      if s["attributes"]["screenshotDisplayType"] == "APP_IPHONE_67":
          for x in api("GET", f"/v1/appScreenshotSets/{s['id']}/appScreenshots")["data"]: api("DELETE", f"/v1/appScreenshots/{x['id']}", raw=True)
  s67 = [s for s in sets if s["attributes"]["screenshotDisplayType"] == "APP_IPHONE_67"]
  SID = s67[0]["id"] if s67 else api("POST", "/v1/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {"screenshotDisplayType": "APP_IPHONE_67"}, "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"]}}}}})["data"]["id"]
  for i in range(1, 8): print("-> screenshot", i, upload("shot", SID, f"shot{i}.png"))
  psets = api("GET", f"/v1/appStoreVersionLocalizations/{loc['id']}/appPreviewSets")["data"]
  for s in psets:
      if s["attributes"]["previewType"] == "IPHONE_67":
          for x in api("GET", f"/v1/appPreviewSets/{s['id']}/appPreviews")["data"]: api("DELETE", f"/v1/appPreviews/{x['id']}", raw=True)
  p67 = [s for s in psets if s["attributes"]["previewType"] == "IPHONE_67"]
  PID = p67[0]["id"] if p67 else api("POST", "/v1/appPreviewSets", {"data": {"type": "appPreviewSets", "attributes": {"previewType": "IPHONE_67"}, "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"]}}}}})["data"]["id"]
  print("-> preview", upload("preview", PID, "preview.mp4", "video/mp4"))
  time.sleep(20)
  for x in api("GET", f"/v1/appScreenshotSets/{SID}/appScreenshots")["data"]: show("shot state", x["attributes"].get("assetDeliveryState"))
  for x in api("GET", f"/v1/appPreviewSets/{PID}/appPreviews")["data"]: show("preview state", x["attributes"].get("assetDeliveryState"))
if MODE != "submit": sys.exit(0)
# ------------------------------------------------------------------ submit
sub = api("POST", "/v1/reviewSubmissions", {"data": {"type": "reviewSubmissions", "attributes": {"platform": "IOS"}, "relationships": {"app": {"data": {"type": "apps", "id": APP}}}}}, raw=True)
if "error" in sub:
    sub = {"data": api("GET", f"/v1/reviewSubmissions?filter[app]={APP}&filter[state]=READY_FOR_REVIEW")["data"][0]}
SUB = sub["data"]["id"]
print("-> add version", api("POST", "/v1/reviewSubmissionItems", {"data": {"type": "reviewSubmissionItems", "relationships": {"reviewSubmission": {"data": {"type": "reviewSubmissions", "id": SUB}}, "appStoreVersion": {"data": {"type": "appStoreVersions", "id": VID}}}}}, raw=True).get("msg", "ok"))
r = patch("reviewSubmissions", SUB, {"submitted": True})
print("-> SUBMITTED" if "error" not in r else "-> submit failed " + r["msg"])
