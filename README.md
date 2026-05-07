# zeroact-memory-mcp

`zeroact-memory` リポジトリ (https://github.com/exally-zeroact/zeroact-memory)
のプロジェクト別 memory/decisions/tasks/rules を読み書きする MCP サーバー。

Vercel Functions で稼働 / Streamable HTTP transport (Claude.ai / Cursor 等から接続可)。

## 提供ツール (6 種)

| ツール             | 引数                                | 用途                              |
|------------------|-----------------------------------|-----------------------------------|
| `list_projects`   | なし                                | 利用可能プロジェクト一覧            |
| `read_memory`     | `project`                           | `projects/{project}/memory.md` 読取り |
| `read_tasks`      | `project`                           | `projects/{project}/tasks.md` 読取り  |
| `read_decisions`  | `project`                           | `projects/{project}/decisions.md` 読取り|
| `read_rules`      | `project`                           | `projects/{project}/rules.md` 読取り  |
| `update_memory`   | `project`, `content`, `message?`   | `memory.md` を全文置換 (commit/push) |

`project` は `daikome` / `exally` / `imanari-ai` のいずれか。

## デプロイ手順

### 1. ローカルセットアップ

```bash
cd C:\Users\zeroa\zeroact-memory-mcp
npm install
```

### 2. GitHub PAT 取得

zeroact-memory リポジトリの content への読み書き権限を持つ Fine-grained PAT を作成:

- Settings → Developer settings → Personal access tokens → Fine-grained
- Repository access: `exally-zeroact/zeroact-memory` のみ選択
- Permissions:
  - Contents: Read and write
  - Metadata: Read-only (自動付与)
- 期限は 90 日 〜 1 年で要更新

### 3. Vercel デプロイ

#### Option A: Vercel CLI (推奨)

```bash
npm install -g vercel
vercel login
vercel link              # 新規プロジェクト作成 or 既存に紐付け
vercel env add GITHUB_TOKEN production       # PAT を入力
vercel env add GITHUB_TOKEN preview          # PAT を入力
vercel env add GITHUB_OWNER production       # exally-zeroact
vercel env add GITHUB_REPO  production       # zeroact-memory
vercel --prod
```

#### Option B: Vercel ダッシュボード

1. https://vercel.com/new から本リポジトリ (`exally-zeroact/zeroact-memory-mcp`) を import
2. Settings → Environment Variables で以下を追加:
   - `GITHUB_TOKEN` = (Fine-grained PAT)
   - `GITHUB_OWNER` = `exally-zeroact`
   - `GITHUB_REPO` = `zeroact-memory`
3. Deploy

### 4. 動作確認

デプロイ後の URL (例: `https://zeroact-memory-mcp.vercel.app`) で:

```bash
node scripts/test-client.mjs https://zeroact-memory-mcp.vercel.app/mcp
```

MCP インスペクター (`npx @modelcontextprotocol/inspector`) でも確認可。

## Claude.ai / Cursor / Claude Code への接続

### Claude.ai (Connectors)

Settings → Connectors → Add custom connector
- URL: `https://<your-vercel-url>/mcp`
- 認証なし (Vercel デプロイ時に Vercel Authentication を有効にするとアクセス制限可)

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "zeroact-memory": {
      "url": "https://<your-vercel-url>/mcp"
    }
  }
}
```

### Claude Code (CLI)

```bash
claude mcp add zeroact-memory https://<your-vercel-url>/mcp
```

## ローカル開発

```bash
npm install
vercel dev    # http://localhost:3000/mcp で稼働
```

`.env.local` に PAT を設定:

```
GITHUB_TOKEN=github_pat_xxx
GITHUB_OWNER=exally-zeroact
GITHUB_REPO=zeroact-memory
```

## ファイル構成

```
zeroact-memory-mcp/
├── api/
│   └── server.ts          # MCP ハンドラー (mcp-handler + Octokit)
├── scripts/
│   └── test-client.mjs    # 簡易動作確認
├── package.json
├── tsconfig.json
├── vercel.json            # rewrites (/mcp → /api/server) + maxDuration
├── .gitignore
└── README.md
```

## ライセンス

ISC (本リポジトリ内部利用)
