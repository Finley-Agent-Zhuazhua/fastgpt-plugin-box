import { createToolHandler, defineToolSet } from "@fastgpt-plugin/sdk-factory";
import {
  createSharedLink,
  downloadFile,
  listCollaborations,
  listFolder,
  searchFiles,
  uploadFile,
} from "./src/operations";
import {
  boxSecretSchema,
  createSharedLinkInputSchema,
  createSharedLinkOutputSchema,
  downloadFileInputSchema,
  downloadFileOutputSchema,
  listCollaborationsInputSchema,
  listCollaborationsOutputSchema,
  listFolderInputSchema,
  listFolderOutputSchema,
  searchFilesInputSchema,
  searchFilesOutputSchema,
  uploadFileInputSchema,
  uploadFileOutputSchema,
  type BoxSecrets,
} from "./src/schemas";

function getSecrets(secrets: BoxSecrets | undefined): BoxSecrets {
  if (!secrets?.accessToken?.trim()) throw new Error("Box accessToken secret is required");
  return secrets;
}

const listFolderHandler = createToolHandler({
  inputSchema: listFolderInputSchema,
  outputSchema: listFolderOutputSchema,
  secretSchema: boxSecretSchema,
  handler: async (input, ctx) => listFolder({ ...input, ...getSecrets(ctx.secrets) }),
});

const searchFilesHandler = createToolHandler({
  inputSchema: searchFilesInputSchema,
  outputSchema: searchFilesOutputSchema,
  secretSchema: boxSecretSchema,
  handler: async (input, ctx) => searchFiles({ ...input, ...getSecrets(ctx.secrets) }),
});

const uploadFileHandler = createToolHandler({
  inputSchema: uploadFileInputSchema,
  outputSchema: uploadFileOutputSchema,
  secretSchema: boxSecretSchema,
  handler: async (input, ctx) => uploadFile({ ...input, ...getSecrets(ctx.secrets) }),
});

const downloadFileHandler = createToolHandler({
  inputSchema: downloadFileInputSchema,
  outputSchema: downloadFileOutputSchema,
  secretSchema: boxSecretSchema,
  handler: async (input, ctx) => downloadFile({ ...input, ...getSecrets(ctx.secrets) }),
});

const createSharedLinkHandler = createToolHandler({
  inputSchema: createSharedLinkInputSchema,
  outputSchema: createSharedLinkOutputSchema,
  secretSchema: boxSecretSchema,
  handler: async (input, ctx) => createSharedLink({ ...input, ...getSecrets(ctx.secrets) }),
});

const listCollaborationsHandler = createToolHandler({
  inputSchema: listCollaborationsInputSchema,
  outputSchema: listCollaborationsOutputSchema,
  secretSchema: boxSecretSchema,
  handler: async (input, ctx) => listCollaborations({ ...input, ...getSecrets(ctx.secrets) }),
});

export default defineToolSet({
  manifest: {
    pluginId: "box",
    name: { en: "Box", "zh-CN": "Box" },
    description: {
      en: "Search, upload, download, share, and manage collaborators in Box.",
      "zh-CN": "搜索、上传、下载、共享 Box 文件并查询协作权限。",
    },
    version: "0.1.0",
    versionDescription: {
      en: "Initial Box enterprise file-management toolset.",
      "zh-CN": "初始 Box 企业文件管理工具集。",
    },
    toolDescription: "Use a Box OAuth access token to manage files through fixed Box API v2 endpoints.",
    tutorialUrl: "https://developer.box.com/reference/",
    tags: ["tools", "productivity"],
    permission: [],
  },
  secretSchema: boxSecretSchema,
  children: [
    {
      id: "listFolder",
      name: { en: "List Folder", "zh-CN": "列出文件夹" },
      description: { en: "List items in a Box folder.", "zh-CN": "列出 Box 文件夹中的内容。" },
      toolDescription: "List Box files and folders with offset pagination.",
      handler: listFolderHandler,
    },
    {
      id: "searchFiles",
      name: { en: "Search Files", "zh-CN": "搜索文件" },
      description: { en: "Search Box files and folders.", "zh-CN": "搜索 Box 文件和文件夹。" },
      toolDescription: "Search Box by text and optional ancestor folder.",
      handler: searchFilesHandler,
    },
    {
      id: "uploadFile",
      name: { en: "Upload File", "zh-CN": "上传文件" },
      description: { en: "Upload content to Box.", "zh-CN": "上传内容到 Box。" },
      toolDescription: "Upload UTF-8 text or base64 bytes to a Box folder.",
      handler: uploadFileHandler,
    },
    {
      id: "downloadFile",
      name: { en: "Download File", "zh-CN": "下载文件" },
      description: { en: "Download a Box file as base64.", "zh-CN": "将 Box 文件下载为 base64。" },
      toolDescription: "Download Box file bytes and optionally decode UTF-8 text.",
      handler: downloadFileHandler,
    },
    {
      id: "createSharedLink",
      name: { en: "Create Shared Link", "zh-CN": "创建共享链接" },
      description: { en: "Create or update a Box shared link.", "zh-CN": "创建或更新 Box 共享链接。" },
      toolDescription: "Create a Box shared link with access and download controls.",
      handler: createSharedLinkHandler,
    },
    {
      id: "listCollaborations",
      name: { en: "List Collaborations", "zh-CN": "查询协作权限" },
      description: { en: "List Box collaborators and roles.", "zh-CN": "查询 Box 协作者和角色。" },
      toolDescription: "List collaborators, roles, and invitation status for a Box file or folder.",
      handler: listCollaborationsHandler,
    },
  ],
});
