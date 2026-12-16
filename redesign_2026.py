"""November 2026 visual refresh. Runs after the existing generator and launch checks.
Source templates live in content-source/redesign-2026. Existing routes and resource
files remain authoritative; this layer updates presentation and preserves SEO.
"""
from pathlib import Path
from urllib.parse import urljoin,urlsplit
from html import escape
import re,json,shutil
from bs4 import BeautifulSoup
import tinycss2
ROOT=Path(__file__).parent
DIST=ROOT/'dist'
SOURCE=ROOT/'content-source/redesign-2026'
DOMAIN='https://www.bluzee.xyz/'


def absolute_links(html,path):
    soup=BeautifulSoup(html,'html.parser')
    base=DOMAIN+path
    for el in soup.find_all(True):
        for key in ['href','src','poster','data-img','data-video','data-source']:
            value=el.get(key)
            if not isinstance(value,str) or not value or value.startswith(('#','mailto:','tel:','data:','javascript:')):continue
            resolved=urljoin(base,value)
            if resolved.startswith(DOMAIN):el[key]='/'+resolved[len(DOMAIN):]
        if el.get('srcset'):
            parts=[]
            for item in el['srcset'].split(','):
                terms=item.strip().split()
                if terms:
                    v=urljoin(base,terms[0]);terms[0]='/'+v[len(DOMAIN):] if v.startswith(DOMAIN) else v;parts.append(' '.join(terms))
            el['srcset']=', '.join(parts)
    return str(soup)


def scoped_css():
    paths=['styles.css','cinematic-v8.css','horizon-v9.css','distinct-v10.css','r2-media.css','purpose.css','media-experience.css','enquiry.css','legacy.css']
    output=[]
    def rules(items):
        out=[]
        for rule in items:
            if rule.type=='qualified-rule':
                selectors=tinycss2.serialize(rule.prelude).strip()
                pref=[]
                for sel in selectors.split(','):
                    sel=sel.strip()
                    if not sel:continue
                    if sel in [':root','body','html']:sel='#legacy-content'
                    else:
                        sel=re.sub(r'^(?:html|body)(?=[ .:#\[])','#legacy-content',sel)
                        if not sel.startswith('#legacy-content'):sel='#legacy-content '+sel
                    pref.append(sel)
                out.append(','.join(pref)+'{'+tinycss2.serialize(rule.content)+'}')
            elif rule.type=='at-rule':
                name=rule.lower_at_keyword
                if name=='import':continue
                if rule.content is not None and name in ['media','supports','layer','container']:
                    out.append('@'+rule.at_keyword+' '+tinycss2.serialize(rule.prelude)+'{'+rules(tinycss2.parse_rule_list(rule.content))+'}')
                else:out.append(tinycss2.serialize([rule]))
        return ''.join(out)
    for name in paths:
        p=DIST/'assets'/name
        if p.exists():output.append(rules(tinycss2.parse_stylesheet(p.read_text(),skip_comments=True,skip_whitespace=True)))
    css='\n'.join(output)
    # The scoped stylesheet is one directory deeper than its original assets.
    css=re.sub(r'url\(([\"\']?)(?![a-z]+:|/|#)([^)\"\']+)\1\)',lambda m:'url("/assets/'+m.group(2)+'")',css)
    (DIST/'assets/redesign/legacy.css').write_text(css)


def video_section(compact=False):
    cfg=json.loads((ROOT/'content-source/dealtailor-video.json').read_text())
    return f'''<section class="sec product-film {'film-compact' if compact else ''}" id="dealtailor-film" aria-labelledby="filmTitle"><div class="wrap film-grid"><div><span class="tag">Bluzee DealTailor™ / Film</span><h2 id="filmTitle" class="split">Meet the intelligence<br>inside your <span class="grad">sales engine.</span></h2><p class="lede">See how Bluzee DealTailor™ connects lead engagement with a useful next step for your sales team.</p><p class="film-caption">Product overview · 5 min 14 sec · Sound on when you choose</p><a class="btn btn-glass mag" href="/contact/index.html?offering=Bluzee%20DealTailor%E2%84%A2">Discuss a trial</a></div><div class="film-stage glow"><video id="dealtailor-overview" controls playsinline preload="none" poster="/assets/redesign/dealtailor-poster.webp" aria-label="Bluzee DealTailor product overview" data-primary-video="{escape(cfg['url'])}" data-fallback-video="/assets/redesign/dealtailor-overview.mp4"><source src="/assets/redesign/dealtailor-overview.mp4" type="video/mp4"><p><a href="/assets/redesign/dealtailor-overview.mp4">Open the product overview video</a></p></video><p class="film-caption">Explore the product. Start a conversation.</p></div></div></section>'''


def legacy_main(soup,path):
    main=soup.select_one('main')
    if not main:return '<section class="sec"><div class="wrap"><h1>Page unavailable</h1><a href="/">Return home</a></div></section>'
    main=BeautifulSoup(absolute_links(str(main),path),'html.parser').select_one('main')
    hero=main.find('section')
    newhero=''
    if hero and hero.find('h1'):
        heading=str(hero.find('h1'))
        heading=re.sub(r'<h1[^>]*>','<h1 id="heroTitle">',heading)
        title=hero.select_one('.eyebrow');intro=hero.select_one('.lede');actions=hero.select_one('.actions')
        image=hero.select_one('.v8-scene img,.hero-scene img,img')
        backdrop=f'<div class="phero-bg"><img src="{image.get("src")}" alt="" fetchpriority="high" data-px="6"></div>' if image else ''
        newhero=f'<section class="phero detail-hero" id="hero">{backdrop}<canvas id="field" aria-hidden="true"></canvas><div class="wrap phero-in hero-in"><span class="tag" data-in>{title.get_text() if title else "Bluzee / Explore"}</span>{heading}<p class="lede" data-in>{intro.get_text() if intro else ""}</p><div class="hero-cta" data-in>{actions.decode_contents() if actions else ""}</div></div></section>'
        hero.decompose()
    for el in main.select('.cta-section,.v8-cta,.v9-cta'):el.decompose()
    for el in main.select('[class]'):
        el['class']=[c for c in el.get('class',[]) if c not in ['reveal','v8-enter','v9-enter']]
    # Retain the real content and resources. Presentation only; no invented claims.
    for el in main.select('a.btn .arrow,button .arrow'):el.decompose()
    # Recompose supporting pages without changing their approved wording or links.
    if path=='sap-capabilities/index.html':
        copy=main.select_one('.legacy-copy')
        if copy:
            groups=[]
            for heading in list(copy.find_all('h2',recursive=False)):
                block=BeautifulSoup('<div class="sap-block"></div>','html.parser').div
                node=heading.next_sibling
                block.append(heading.extract())
                while node is not None and getattr(node,'name',None)!='h2':
                    following=node.next_sibling
                    block.append(node.extract())
                    node=following
                groups.append(block)
            if len(groups)==4:
                images=list(groups[2].select('.legacy-gallery img'))
                copy.clear()
                copy['class']=['wrap','legacy-copy','sap-layout']
                for block,kind in zip(groups,['sap-intro','sap-model','sap-ecosystem','sap-download']):
                    block['class']=['sap-block',kind]
                    copy.append(block)
                if images:
                    visual=BeautifulSoup('<figure class="sap-lead-visual"></figure>','html.parser').figure
                    visual.append(images[0].extract())
                    groups[0].insert_after(visual)
    if path=='team-4/index.html':
        grid=main.select_one('.legacy-industry-grid')
        if grid:
            for n,card in enumerate(grid.find_all('article',recursive=False),1):
                card['class']=['industry-tile']
                card['data-sector']=f'{n:02d}'
    body=f'{newhero}<div id="legacy-content">{main.decode_contents()}</div>'
    if path=='products/dealtailor/index.html':body=newhero+video_section()+f'<div id="legacy-content">{main.decode_contents()}</div>'
    return body+'\n'+(SOURCE/'partials/cta.html').read_text()


def finalise():
    assets=DIST/'assets/redesign';assets.mkdir(parents=True,exist_ok=True)
    shutil.copytree(SOURCE/'vendor',assets/'vendor',dirs_exist_ok=True)
    (assets/'site.css').write_text((SOURCE/'styles.css').read_text()+'\n'+(SOURCE/'refinements.css').read_text())
    (assets/'site.js').write_text((SOURCE/'main.js').read_text()+'\n'+(SOURCE/'enhancements.js').read_text())
    shutil.copy2(SOURCE/'layout.css',assets/'layout.css')
    shutil.copy2(SOURCE/'legal.css',assets/'legal.css')
    scoped_css()
    mapping={'index.html':'home','about/index.html':'about','offerings/index.html':'offerings','events/index.html':'events','testimonials/index.html':'testimonials','contact/index.html':'contact'}
    layout=(SOURCE/'layout.html').read_text()
    for page in sorted(DIST.rglob('*.html')):
        rel=page.relative_to(DIST).as_posix()
        if rel.startswith('handoff/'):continue
        original=BeautifulSoup(page.read_text(),'html.parser')
        title=original.title.get_text() if original.title else 'Bluzee'
        description=original.select_one('meta[name=description]')
        desc=description.get('content','') if description else ''
        seo=[]
        for el in original.select('link[rel=canonical],meta[name=robots],meta[property],meta[name^=twitter],script[type="application/ld+json"]'):seo.append(str(el))
        if not original.select_one('link[rel=canonical]'):seo.append(f'<link rel="canonical" href="{DOMAIN+rel}">')
        if rel in mapping:
            key=mapping[rel]
            body=(SOURCE/'pages'/f'{key}.html').read_text().replace('<!--#cta-->',(SOURCE/'partials/cta.html').read_text()).replace('{{dealtailor_video}}',video_section(True))
            # Anchor compatibility with links already distributed from the existing website.
            if key=='about':body=body.replace('id="purpose"','id="purpose"',1)
        else:key='offerings' if rel.startswith(('products/','services/')) else '';body=legacy_main(original,rel)
        policy_page=rel in {'privacy-policy/index.html','dealtailor-terms/index.html','data-deletion/index.html'}
        if policy_page:body=body.replace('class="phero detail-hero"','class="phero detail-hero policy-hero"',1)
        html=layout.replace('{{title}}',escape(title)).replace('{{desc}}',escape(desc,quote=True)).replace('{{seo}}','\n'.join(seo)).replace('{{main}}',body).replace('{{label}}',mapping.get(rel,'Bluzee').title())
        html=html.replace('</head>','<link rel="stylesheet" href="/assets/redesign/legacy.css">\n</head>') if rel not in mapping else html
        html=html.replace('</head>','<link rel="stylesheet" href="/assets/redesign/layout.css">\n</head>')
        if policy_page:html=html.replace('</head>','<link rel="stylesheet" href="/assets/redesign/legal.css">\n</head>')
        if rel=='contact/index.html':html=html.replace('</body>','<script src="/assets/enquiry.js" defer></script></body>')
        soup=BeautifulSoup(html,'html.parser')
        # Keep the actual Meta app display name exact, without brand-decoration suffixes.
        for app_name in soup.select('[data-meta-app]'):app_name.string='DealTailor'
        for a in soup.select('[data-nav]'):
            if a['data-nav']==key:a['aria-current']='page'
        # Consistent shared buttons and no arrow-only text in buttons.
        for btn in soup.select('.hero-cta .btn'):
            if 'btn-glow' not in btn.get('class',[]) and 'btn-glass' not in btn.get('class',[]):btn['class']+=['btn-glass' if 'secondary' in btn.get('class',[]) else 'btn-glow']
        for span in soup.select('.btn .arrow,.btn .ic'):span.decompose()
        for player in soup.select('[data-video]'):
            player['data-source']=player.get('data-source',player['data-video'])
        for img in soup.select('img'):
            if not img.has_attr('alt'):img['alt']=''
            if not img.has_attr('decoding'):img['decoding']='async'
        page.write_text(str(soup))
    # Make contact controller wording match the redesigned buttons.
    p=DIST/'assets/enquiry.js';p.write_text(p.read_text().replace('Send enquiry ↗','Send enquiry'))
    # Remove retired portrait bytes and downloadable stale leadership inventories from the public build.
    for p in DIST.rglob('*'):
        if p.is_file() and re.search('tawfiq|swailem',p.name,re.I):p.unlink()
    for p in (DIST/'handoff').glob('*'):
        if p.suffix not in ['.json','.csv','.md','.txt']:continue
        text=p.read_text()
        if re.search('tawfiq|swailem',text,re.I):p.unlink()
    print('November refresh complete: shared design, preserved detail pages, contact and video.')

if __name__=='__main__':finalise()
