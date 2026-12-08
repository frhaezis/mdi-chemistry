"""Check binding names and deployment metadata without printing any secret values."""
import json
import os
import urllib.error
import urllib.request

account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
token = os.environ["CLOUDFLARE_API_TOKEN"]
base = f"https://api.cloudflare.com/client/v4/accounts/{account}"


def get(path, label):
    req = urllib.request.Request(base + path, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=15) as result:
            return json.load(result)["result"]
    except urllib.error.HTTPError as error:
        print(f"{label}: HTTP {error.code}")
        return None


project = get("/pages/projects/mdi-elements", "Pages settings")
if project is None:
    raise SystemExit(1)
prod = project.get("deployment_configs", {}).get("production", {})
values = prod.get("env_vars") or {}
auth = values.get("AUTH_SECRET") or {}
teacher = values.get("TEACHER_PASSWORD") or {}
print("AUTH_SECRET present:", bool(auth))
print("TEACHER_PASSWORD present:", bool(teacher))
if teacher.get("type") == "plain_text" and isinstance(teacher.get("value"), str):
    value = teacher["value"]
    print("Teacher password meets length and whitespace rules:", 6 <= len(value) <= 64 and value == value.strip())
print("D1 bindings:", sorted((prod.get("d1_databases") or {}).keys()))
print("R2 bindings:", sorted((prod.get("r2_buckets") or {}).keys()))
databases = get("/d1/database", "D1 inventory")
if databases is not None:
    print("Existing D1 database names:", ", ".join(sorted(db["name"] for db in databases)))
