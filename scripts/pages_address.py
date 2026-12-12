from pathlib import Path
import re

project_name = (Path(__file__).resolve().parents[1] / 'reports/pages-project.txt').read_text().strip()
if not re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?',project_name):
    raise ValueError('Invalid Cloudflare Pages project name')

public_domain = (Path(__file__).resolve().parents[1] / 'reports/pages-domain.txt').read_text().strip()
if not re.fullmatch(r'[a-z0-9-]+(?:\.[a-z0-9-]+)+',public_domain):
    raise ValueError('Invalid public domain')
