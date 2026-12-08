# Sugar Smart Kitchen (Netlify)

Static page (`index.html`) plus one Netlify Function (`netlify/functions/ai.mjs`) that reads photos with the Claude API.

## Deploy
1. Put this folder in a new Git repo and connect it in Netlify (Add new site > Import an existing project), or run `npx netlify-cli deploy --prod` from this folder.
   Dragging the folder onto Netlify Drop publishes the page, but may not include the function.
2. Site settings > Environment variables:
   - `ANTHROPIC_API_KEY`  your Claude API key (never put it in index.html)
   - `SITE_CODE`          a short family code. The app asks for it once on each phone. Without it, anyone with the link can spend your API credits.
   - `CLAUDE_MODEL`       optional, defaults to claude-sonnet-5-5
3. Redeploy after setting variables.

## Notes
- Recipes, diary and plan are saved in each phone's browser, not on the server.
- Without the function, everything works except "Read with Claude" buttons.
- Reading a reel from a link is not included. Pasting the caption or uploading a screen recording works.
