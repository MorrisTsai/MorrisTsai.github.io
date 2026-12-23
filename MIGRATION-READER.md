# Migration Reading Room

The existing public reading room is published at https://www.rewardschool.com.au/migration/.
This is the primary publication target, including all future reading-room updates
(user instruction, 2026-11-19). The homepage links directly to the reading room in the main navigation, with separate links for question lookup, the bilingual library and cases below the university and graduation guidance.

Sites version 29 was published from the synchronized source checkout
`../Migration/migration-reader-release203/.sites-checkout` at commit
`0eaf0fc8f82ad49f4d5f3352731e9402ae29c9ba`. Use the current Sites source
for future Worker releases. The older sibling checkout lacks the PR API.
The Worker also serves /api/pr/status, /api/pr/analyse and /api/pr/extract.
Run scripts/check-pr-api.mjs and scripts/check-law-agent.mjs after building. After changing and validating that application,
run from this checkout:

```
node scripts/sync-migration-reader.mjs ../Migration/migration-reader-release203/.sites-checkout/dist
```

An alternate source `dist` path can be supplied as the first argument. The exporter
copies only static output and adds this deployment's canonical URL and a return
link to Reward School. It excludes the generated Worker and configures the public
search API base URL. `migration-release.json` records the shipped file hashes.
Do not manually repeat application edits in the exported `migration/` directory.
The `.openai` identity, Git data, research files and private downloads are not copied.

The original Sites URL remains available. Browser reading records stay with the
origin on which they were created; users can export/import the existing JSON backup
through the reading room's My Bookmarks interface when changing origins.

## Search backend

GitHub Pages serves the frontend at `/migration/`; it does not execute backend
code. The browser sends its two sequential search requests to the existing Sites
Cloudflare Worker. `mrr-search-api` is the public endpoint configuration, never an
API key. The Worker explicitly accepts the www and apex Reward School origins and
handles JSON preflights. Credentials are omitted; only the question and selected
public law sources are processed. DeepSeek's key remains a Sites runtime secret.

After API changes, publish the Sites backend as well as this static frontend.
After either kind of release, verify the real Reward School search page and exact
paragraph links. Do not claim a complete release based only on the secondary URL.
