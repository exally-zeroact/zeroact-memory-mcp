import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { Octokit } from "@octokit/rest";

// 環境変数
const GITHUB_OWNER = process.env.GITHUB_OWNER || "exally-zeroact";
const GITHUB_REPO = process.env.GITHUB_REPO || "zeroact-memory";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

// プロジェクト一覧 (固定)
const KNOWN_PROJECTS = ["daikome", "exally", "imabari-ai"] as const;
type Project = (typeof KNOWN_PROJECTS)[number];

const ProjectSchema = z.enum(KNOWN_PROJECTS);

// Octokit インスタンスを遅延初期化
let _octokit: Octokit | null = null;
function octokit(): Octokit {
  if (!_octokit) {
    _octokit = new Octokit({ auth: GITHUB_TOKEN });
  }
  return _octokit;
}

// GitHub から markdown を取得
async function getFile(project: Project, file: string): Promise<string> {
  const path = `projects/${project}/${file}`;
  const res = await octokit().repos.getContent({
    owner: GITHUB_OWNER,
    repo: GITHUB_REPO,
    path,
  });
  if (Array.isArray(res.data) || res.data.type !== "file") {
    throw new Error(`${path} はファイルではありません`);
  }
  // base64 → utf8
  return Buffer.from((res.data as { content: string }).content, "base64").toString("utf-8");
}

// GitHub にファイルを書き込み (作成 or 更新)
async function putFile(
  project: Project,
  file: string,
  content: string,
  message: string,
): Promise<{ commitSha: string; htmlUrl: string }> {
  const path = `projects/${project}/${file}`;
  // 既存 sha を取得 (失敗 = 新規)
  let sha: string | undefined;
  try {
    const cur = await octokit().repos.getContent({
      owner: GITHUB_OWNER,
      repo: GITHUB_REPO,
      path,
    });
    if (!Array.isArray(cur.data) && cur.data.type === "file") {
      sha = (cur.data as { sha: string }).sha;
    }
  } catch (e: unknown) {
    // 404 → 新規作成
  }
  const res = await octokit().repos.createOrUpdateFileContents({
    owner: GITHUB_OWNER,
    repo: GITHUB_REPO,
    path,
    message,
    content: Buffer.from(content, "utf-8").toString("base64"),
    sha,
    committer: { name: "zeroact-memory-mcp", email: "mcp@zeroact.local" },
    author: { name: "zeroact-memory-mcp", email: "mcp@zeroact.local" },
  });
  return {
    commitSha: res.data.commit.sha || "",
    htmlUrl: res.data.commit.html_url || "",
  };
}

// MCP ハンドラー
const handler = createMcpHandler((server) => {
  server.tool(
    "list_projects",
    "利用可能な zeroact-memory プロジェクトの一覧を返します。",
    {},
    async () => {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ projects: KNOWN_PROJECTS }, null, 2),
          },
        ],
      };
    },
  );

  server.tool(
    "read_memory",
    "指定プロジェクトの projects/{project}/memory.md を返します。" +
      "  プロジェクト現状・実装状況・データ構成・コードベース知見が記載されています。",
    { project: ProjectSchema },
    async ({ project }) => {
      const text = await getFile(project, "memory.md");
      return { content: [{ type: "text", text }] };
    },
  );

  server.tool(
    "read_tasks",
    "指定プロジェクトの projects/{project}/tasks.md を返します。" +
      "  P0/P1/P2/P3 優先度別の残タスク一覧。",
    { project: ProjectSchema },
    async ({ project }) => {
      const text = await getFile(project, "tasks.md");
      return { content: [{ type: "text", text }] };
    },
  );

  server.tool(
    "read_decisions",
    "指定プロジェクトの projects/{project}/decisions.md を返します。" +
      "  主要な技術選定・運用判断の履歴 (時系列・新しい順)。",
    { project: ProjectSchema },
    async ({ project }) => {
      const text = await getFile(project, "decisions.md");
      return { content: [{ type: "text", text }] };
    },
  );

  server.tool(
    "read_rules",
    "指定プロジェクトの projects/{project}/rules.md を返します。" +
      "  プロジェクト固有の守るべき制約・禁止事項。",
    { project: ProjectSchema },
    async ({ project }) => {
      const text = await getFile(project, "rules.md");
      return { content: [{ type: "text", text }] };
    },
  );

  server.tool(
    "update_memory",
    "指定プロジェクトの projects/{project}/memory.md を更新します。" +
      "  既存内容は上書きされます (差分 patch ではなく全文置換)。" +
      "  必要に応じて message でコミットメッセージを指定可。",
    {
      project: ProjectSchema,
      content: z.string().min(1).describe("memory.md の新しい全文"),
      message: z
        .string()
        .optional()
        .describe("コミットメッセージ (省略時は自動生成)"),
    },
    async ({ project, content, message }) => {
      const msg =
        message ||
        `chore(memory): update ${project}/memory.md via mcp at ${new Date().toISOString()}`;
      const r = await putFile(project, "memory.md", content, msg);
      return {
        content: [
          {
            type: "text",
            text:
              `✅ updated projects/${project}/memory.md\n` +
              `commit: ${r.commitSha}\n` +
              `url: ${r.htmlUrl}`,
          },
        ],
      };
    },
  );
});

export { handler as GET, handler as POST, handler as DELETE };
