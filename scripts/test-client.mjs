// 簡易 MCP クライアント (動作確認用)
// 使い方: node scripts/test-client.mjs <endpoint-url>
// 例:    node scripts/test-client.mjs https://zeroact-memory-mcp.vercel.app/mcp

const url = process.argv[2] || "http://localhost:3000/mcp";

async function rpc(method, params, id = 1) {
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  });
  const text = await res.text();
  // text/event-stream の場合は data: 行をパース
  if (text.startsWith("event:") || text.includes("data:")) {
    const match = text.match(/data:\s*(\{[\s\S]*?\})\s*$/m);
    if (match) return JSON.parse(match[1]);
  }
  try { return JSON.parse(text); } catch { return { raw: text }; }
}

(async () => {
  console.log("--- initialize ---");
  console.log(JSON.stringify(
    await rpc("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "test-client", version: "0.1" },
    }),
    null, 2
  ));

  console.log("\n--- tools/list ---");
  console.log(JSON.stringify(await rpc("tools/list", {}), null, 2));

  console.log("\n--- tools/call list_projects ---");
  console.log(JSON.stringify(
    await rpc("tools/call", { name: "list_projects", arguments: {} }),
    null, 2
  ));

  console.log("\n--- tools/call read_memory daikome ---");
  const r = await rpc("tools/call", {
    name: "read_memory",
    arguments: { project: "daikome" },
  });
  // memory.md は長いので先頭 800 文字だけ表示
  if (r.result?.content?.[0]?.text) {
    console.log(r.result.content[0].text.slice(0, 800), "...");
  } else {
    console.log(JSON.stringify(r, null, 2));
  }
})().catch((e) => {
  console.error("FATAL:", e);
  process.exit(1);
});
