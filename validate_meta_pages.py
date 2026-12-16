"""Offline checks for the public Meta policy pages; no messages are sent."""
from pathlib import Path
import json
import re
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent
DIST = ROOT / 'dist'
ROUTES = ('privacy-policy', 'dealtailor-terms', 'data-deletion')
issues = []
checks = 0

def check(condition, message):
    global checks
    checks += 1
    if not condition:
        issues.append(message)

pages = list(DIST.rglob('*.html'))
for page in pages:
    soup = BeautifulSoup(page.read_text(encoding='utf-8'), 'html.parser')
    footer = soup.find('footer')
    for route in ROUTES:
        check(footer and footer.find('a', href=f'/{route}/'), f'{page.relative_to(ROOT)}: missing footer link {route}')
    check(len(soup.select('script[src="https://ai.bluzee.net/webchat.js"]')) == 1,
          f'{page.relative_to(ROOT)}: live chat integration missing or duplicated')

sitemap = ET.parse(DIST / 'sitemap.xml')
locations = [e.text for e in sitemap.findall('.//{*}loc')]
for route in ROUTES:
    path = DIST / route / 'index.html'
    check(path.exists(), f'{route}: missing built page')
    soup = BeautifulSoup(path.read_text(encoding='utf-8'), 'html.parser')
    article = soup.select_one('.legal-document')
    check(article is not None, f'{route}: missing article')
    check(len(soup.find_all('h1')) == 1, f'{route}: expected one main heading')
    canonical = soup.find('link', rel='canonical')
    check(canonical and canonical.get('href') == f'https://www.bluzee.xyz/{route}/', f'{route}: incorrect canonical URL')
    check(f'https://www.bluzee.xyz/{route}/' in locations, f'{route}: absent from sitemap')
    check(soup.select_one('link[href="/assets/redesign/legal.css"]'), f'{route}: missing policy stylesheet')
    check(article.select_one('time[datetime="2026-12-16"]'), f'{route}: missing update date')
    check(article.find('a', href=re.compile(r'^mailto:inbox@bluzee\.xyz')), f'{route}: missing privacy contact')
    check(not re.search(r'\[(?:privacy email|date|Lawyer|name of|put today)', article.get_text(), re.I), f'{route}: unresolved drafting placeholder')
    for app in article.select('[data-meta-app]'):
        check(app.get_text() == 'DealTailor', f'{route}: incorrect Meta app display name')
    ids = [e['id'] for e in soup.select('[id]')]
    check(len(ids) == len(set(ids)), f'{route}: duplicate anchor IDs')
    for a in article.select('a[href^="#"]'):
        check(a['href'][1:] in ids, f'{route}: broken contents link {a["href"]}')

privacy = BeautifulSoup((DIST / 'privacy-policy/index.html').read_text(encoding='utf-8'), 'html.parser')
h2_ids = [h.get('id') for h in privacy.select('.legal-document h2')]
check(h2_ids.index('dealtailor-whatsapp') == h2_ids.index('service-data') + 1,
      'WhatsApp disclosure must follow Service and product data')
for phrase in ('Formspree', 'Namecheap', 'Cloudflare', 'one hour', '30 days', 'six months', '5 business days'):
    check(phrase in privacy.get_text(), f'Privacy: expected disclosure missing: {phrase}')
deletion = BeautifulSoup((DIST / 'data-deletion/index.html').read_text(encoding='utf-8'), 'html.parser').select_one('.legal-document')
for phrase in ('5 business days', '30 calendar days of verification', '30 calendar days of the verified request', 'Disconnecting is different from deleting data'):
    check(phrase in deletion.get_text(), f'Deletion: missing confirmed commitment: {phrase}')
check(not deletion.find('form'), 'Deletion instructions must not imply an implemented callback/form')
print(json.dumps({'pages': len(pages), 'checks': checks, 'live_submissions': 0, 'issues': issues}, indent=2))
raise SystemExit(1 if issues else 0)
