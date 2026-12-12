"""Check binding names and deployment metadata without printing any secret values."""
from pages_address import project_name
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


project = get(f"/pages/projects/{project_name}", "Pages settings")
if project is None:
    raise SystemExit(1)
print("Pages project and subdomain:",project.get("name"),project.get("subdomain"))
prod = project.get("deployment_configs", {}).get("production", {})
values = prod.get("env_vars") or {}
auth = values.get("AUTH_SECRET") or {}
teacher = values.get("TEACHER_PASSWORD") or {}
print("AUTH_SECRET present:", bool(auth))
print("TEACHER_PASSWORD present:", bool(teacher))
for name in ("TEACHER_EMAIL", "GMAIL_APP_PASSWORD"):
    print(name, "configured as secret:", (values.get(name) or {}).get("type") == "secret_text")
if teacher.get("type") == "plain_text" and isinstance(teacher.get("value"), str):
    value = teacher["value"]
    print("Teacher password meets length and whitespace rules:", 6 <= len(value) <= 64 and value == value.strip())
print("D1 bindings:", sorted((prod.get("d1_databases") or {}).keys()))
print("R2 bindings:", sorted((prod.get("r2_buckets") or {}).keys()))
databases = get("/d1/database", "D1 inventory")
if databases is not None:
    print("Existing D1 database names:", ", ".join(sorted(db["name"] for db in databases)))

print("Configured production branch:", project.get("production_branch"))
for label, deployment in [
    ("Latest", project.get("latest_deployment")),
    ("Active production", project.get("canonical_deployment")),
]:
    if not deployment:
        continue
    print(label, "environment:", deployment.get("environment"), "branch:", deployment.get("deployment_trigger", {}).get("metadata", {}).get("branch"))
    print(label, "URL:", deployment.get("url"))
    details = get(f"/pages/projects/{project_name}/deployments/" + deployment["id"], label)
    if details is None:
        continue
    print(label, "settings metadata:", sorted(key for key in details if "env" in key or "bind" in key or "config" in key))
    vars_on_deployment = details.get("env_vars") or {}
    print(label, "auth variable names:", sorted(set(vars_on_deployment) & {"AUTH_SECRET", "TEACHER_PASSWORD", "TEACHER_EMAIL", "GMAIL_APP_PASSWORD"}))
print("Project auth variable types:", auth.get("type"), teacher.get("type"))
