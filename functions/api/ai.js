// Reads photos for the Sugar Smart Kitchen app with the Claude API.
// Cloudflare Pages Function (route /api/ai). Set these in Cloudflare Pages > Settings > Variables and Secrets: GEMINI_API_KEY (free, from aistudio.google.com) or ANTHROPIC_API_KEY, SITE_CODE (strongly recommended), CLAUDE_MODEL (optional).
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });

export async function onRequest({ request: req, env }) {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const code = env.SITE_CODE;
  if (code && req.headers.get("x-site-code") !== code) return json({ error: "Unauthorized" }, 401);
  const gkey = env.GEMINI_API_KEY, key = env.ANTHROPIC_API_KEY;
  if (!gkey && !key) return json({ error: "Missing GEMINI_API_KEY" }, 500);

  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const prompt = body && body.prompt;
  const images = Array.isArray(body && body.images) ? body.images : [];
  if (typeof prompt !== "string" || prompt.length > 12000) return json({ error: "Bad prompt" }, 400);
  if (images.length > 10) return json({ error: "Too many images" }, 400);
  for (const d of images) {
    if (typeof d !== "string" || !d.startsWith("data:image/jpeg;base64,") || d.length > 3_000_000) return json({ error: "Bad image" }, 400);
  }

  let text = "";
  if (gkey) {
    // Free Google Gemini tier (key from aistudio.google.com)
    const parts = images.map((d) => ({ inline_data: { mime_type: "image/jpeg", data: d.split(",")[1] } }));
    parts.push({ text: prompt + "\n\nReturn only the JSON object, with no other text." });
    const models = env.GEMINI_MODEL ? [env.GEMINI_MODEL] : ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-flash-latest"];
    let r = null;
    for (const m of models) {
      r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent", {
        method: "POST",
        headers: { "x-goog-api-key": gkey, "content-type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.2 } }),
      });
      if (r.status !== 404) break;
    }
    if (r.status === 429) return json({ error: "Rate limited" }, 429);
    if (!r.ok) { let why = ""; try { const e = await r.json(); why = (e.error && e.error.message) || ""; } catch {} return json({ error: "Gemini " + r.status + ": " + why.slice(0, 200) }, 502); }
    const data = await r.json();
    text = ((data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || []).map((b) => b.text || "").join("");
  } else {
    const content = images.map((d) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: d.split(",")[1] } }));
    content.push({ type: "text", text: prompt + "\n\nReturn only the JSON object, with no other text." });
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: env.CLAUDE_MODEL || "claude-sonnet-5-5", max_tokens: 2000, messages: [{ role: "user", content }] }),
    });
    if (r.status === 429) return json({ error: "Rate limited" }, 429);
    if (!r.ok) return json({ error: "Claude API error " + r.status }, 502);
    const data = await r.json();
    text = (data.content || []).map((b) => b.text || "").join("");
  }
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return json({ error: "No JSON in answer" }, 502);
  try { return json({ value: JSON.parse(m[0]) }); } catch { return json({ error: "Bad JSON from Claude" }, 502); }
}
