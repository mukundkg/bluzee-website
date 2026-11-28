# Bluzee website enhancement — 27 November 2026

Review release. Nothing has been pushed to GitHub or published to www.bluzee.xyz.
Start with the accompanying Bluzee_Website_Update_Guide.pdf.

## What this contains

All 43 website pages, 12 existing PDFs, original media links and prepared local
assets; the original Python generator plus the November presentation layer.
Home, About, Offerings, Events, Testimonials and Contact adopt the supplied new
visual direction. The remaining pages retain their detailed content with the
new shared navigation, footer and styling. The two retired About profiles have
been removed. Barry's historical interview remains in the events archive without
a current advisor designation. The DealTailor overview appears on Home and its
product page. The new enquiry form retains the existing Formspree endpoints.

## Preview locally

Install Python 3 if needed. Open a terminal in this website folder and run:

    python -m http.server 8000 --directory dist

Open http://localhost:8000/ in your browser. On Windows, `py -3` can be used
instead of `python`. On macOS, `python3` may be the command. Do not double-click
HTML files: the site uses root-relative paths and must be served over HTTP.
The supplied dist is already built; previewing does not require Python packages.
The contact form is connected to real Formspree, even in preview. Submit only
intentional test enquiries. No emails were sent during the automated checks.

## Deployment (preview first)

Use the existing GitHub bluzee-website repository. Back up main, create a review
branch, apply the release, then push that branch to obtain a Cloudflare preview.
Do not merge into main until the preview has been reviewed and the R2 video
uploaded. Cloudflare settings remain: project bluzee-website, production main,
framework None, build command exit 0, output dist. Keep dist at repository root.
Python does not run on Cloudflare with this configuration: commit the rebuilt
dist together with source edits. No domain, DNS, MX or email changes are needed.

## Editing and rebuilding

    python -m pip install -r requirements.txt
    python build.py
    python validate_redesign.py
    python validate_launch.py
    python validate_media.py
    node validate_enquiry.cjs

Node.js is required only for JavaScript checks. Prepared assets and PDFs inside
dist are required build inputs: do not delete dist before building.

- Six main page templates: content-source/redesign-2026/pages/*.html
- Shared header/footer: content-source/redesign-2026/layout.html
- Shared contact CTA: content-source/redesign-2026/partials/cta.html
- Appearance: styles.css and refinements.css in that source directory
- Interactions: main.js and enhancements.js in that source directory
- Product/service copy: content.py, build.py and their original enhancement layers
- Current leadership/vision records: content-source/leadership-vision-mission-guide.json
  and the About template (update both if editing these records)
- Video configuration: content-source/dealtailor-video.json
- Enquiry endpoints: content-source/enquiry-forms.json
- Existing R2 references: content-source/r2-media.json
- Brochures: dist/brochures; ERP guide: dist/resources

Original generation layers run first; redesign_2026.py runs last. Edit source,
not just generated HTML, to prevent changes disappearing during a later build.
After intentionally replacing a PDF, update its SHA-256 entry in
content-source/redesign-2026/resource-hashes.json so the validation records the
new approved resource. Never update hashes merely to silence an unexpected change.

## Video and contact configuration

Upload Bluzee_DealTailor_Overview_Nov_2026.mp4 to the existing R2 bucket under
Videos/. Target URL:
https://media.bluzee.xyz/Videos/Bluzee_DealTailor_Overview_Nov_2026.mp4
The MP4 is H.264/AAC, 720p, 5:14 and about 20.3 MiB. It has not been uploaded by
this task. Local and pages.dev previews use the included same-video fallback.
The live domain selects R2, with fallback on a loading error.

General form: mbgggrko -> inbox@bluzee.xyz
DealTailor/Dimaq form: mjyyyboo -> ai@bluzee.xyz
Those recipients are configured inside Formspree; changing website text alone
does not change the actual destination inbox.

## Scope of validation

See validation/ in the release package. Offline enquiry simulations cover success,
validation failures, timeouts, server errors and recovery; actual inbox delivery
requires an intentional preview test. The live public site's content was compared
with the recovered October backup, but the current private GitHub repository
was not accessed. Review any newer repository edits before applying this release.
No complete R2 archive, credentials, Git history or private submissions are included.
