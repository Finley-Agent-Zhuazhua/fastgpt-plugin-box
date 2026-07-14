import type {
  InputSchemaMetaType,
  OutputSchemaMetaType,
  SecretSchemaMetaType,
} from "@fastgpt-plugin/sdk-factory";
import z from "zod";

const idSchema = z.string().min(1).max(255).meta({
  title: "Box ID",
  description: "A Box file or folder ID. The root folder ID is 0.",
  toolDescription: "Box item ID.",
} satisfies InputSchemaMetaType);

const itemTypeSchema = z.enum(["file", "folder"]).default("file").meta({
  title: "Item type",
  description: "Whether the Box item is a file or folder.",
  toolDescription: "Box item type.",
} satisfies InputSchemaMetaType);

export const boxSecretSchema = z.object({
  accessToken: z.string().min(1).max(4096).meta({
    title: "Box access token",
    description: "Box OAuth 2.0 access token. Store it as a FastGPT secret and grant only the scopes required by the tools.",
    isSecret: true,
  } satisfies SecretSchemaMetaType),
});

export const listFolderInputSchema = z.object({
  folderId: idSchema.default("0"),
  limit: z.number().int().min(1).max(1000).default(100).meta({
    title: "Limit",
    description: "Maximum number of entries to return.",
    toolDescription: "Maximum Box entries.",
  } satisfies InputSchemaMetaType),
  offset: z.number().int().min(0).max(10_000_000).default(0).meta({
    title: "Offset",
    description: "Number of entries to skip for pagination.",
    toolDescription: "Box pagination offset.",
  } satisfies InputSchemaMetaType),
});

export const searchFilesInputSchema = z.object({
  query: z.string().min(1).max(1024).meta({
    title: "Search query",
    description: "Text to search for in Box file and folder names or content.",
    toolDescription: "Box search text.",
  } satisfies InputSchemaMetaType),
  ancestorFolderId: idSchema.optional().nullable().meta({
    title: "Ancestor folder ID",
    description: "Optional folder ID that limits the search scope.",
    toolDescription: "Optional Box ancestor folder ID.",
  } satisfies InputSchemaMetaType),
  type: z.enum(["file", "folder", "all"]).default("all").meta({
    title: "Item type filter",
    description: "Restrict results to files, folders, or both.",
    toolDescription: "Box search item type.",
  } satisfies InputSchemaMetaType),
  limit: z.number().int().min(1).max(1000).default(100).meta({
    title: "Limit",
    description: "Maximum number of search results.",
    toolDescription: "Maximum Box search results.",
  } satisfies InputSchemaMetaType),
  offset: z.number().int().min(0).max(10_000_000).default(0).meta({
    title: "Offset",
    description: "Number of search results to skip.",
    toolDescription: "Box search pagination offset.",
  } satisfies InputSchemaMetaType),
});

export const uploadFileInputSchema = z.object({
  parentFolderId: idSchema.default("0"),
  fileName: z.string().min(1).max(255).meta({
    title: "File name",
    description: "Name for the new Box file.",
    toolDescription: "Box file name.",
  } satisfies InputSchemaMetaType),
  contentText: z.string().max(10_000_000).optional().nullable().meta({
    title: "Text content",
    description: "UTF-8 text to upload. Provide exactly one of contentText or contentBase64.",
    toolDescription: "Text content to upload.",
  } satisfies InputSchemaMetaType),
  contentBase64: z.string().min(1).max(50_000_000).optional().nullable().meta({
    title: "Base64 content",
    description: "Base64-encoded binary content. Provide exactly one of contentText or contentBase64.",
    toolDescription: "Base64-encoded content to upload.",
  } satisfies InputSchemaMetaType),
}).refine(
  (input) => [typeof input.contentText === "string", typeof input.contentBase64 === "string"].filter(Boolean).length === 1,
  "Provide exactly one of contentText or contentBase64.",
);

export const downloadFileInputSchema = z.object({
  fileId: idSchema,
  decodeText: z.boolean().default(false).meta({
    title: "Decode text",
    description: "Also return UTF-8 text. Keep disabled for binary files.",
    toolDescription: "Whether to decode downloaded bytes as UTF-8 text.",
  } satisfies InputSchemaMetaType),
});

export const createSharedLinkInputSchema = z.object({
  itemType: itemTypeSchema,
  itemId: idSchema,
  access: z.enum(["open", "company", "collaborators"]).default("open").meta({
    title: "Link access",
    description: "Who can access the shared link.",
    toolDescription: "Box shared-link access level.",
  } satisfies InputSchemaMetaType),
  canDownload: z.boolean().default(true).meta({
    title: "Allow download",
    description: "Whether viewers may download the shared content.",
    toolDescription: "Whether downloading is allowed.",
  } satisfies InputSchemaMetaType),
});

export const listCollaborationsInputSchema = z.object({
  itemType: itemTypeSchema,
  itemId: idSchema,
  limit: z.number().int().min(1).max(1000).default(100).meta({
    title: "Limit",
    description: "Maximum number of collaborations to return.",
    toolDescription: "Maximum Box collaborations.",
  } satisfies InputSchemaMetaType),
  offset: z.number().int().min(0).max(10_000_000).default(0).meta({
    title: "Offset",
    description: "Number of collaborations to skip.",
    toolDescription: "Box collaboration pagination offset.",
  } satisfies InputSchemaMetaType),
});

const fileOutputSchema = z.object({
  id: z.string().optional().meta({ title: "ID" } satisfies OutputSchemaMetaType),
  name: z.string().optional().meta({ title: "Name" } satisfies OutputSchemaMetaType),
  type: z.string().optional().meta({ title: "Type" } satisfies OutputSchemaMetaType),
  parentId: z.string().optional().meta({ title: "Parent ID" } satisfies OutputSchemaMetaType),
  size: z.number().nonnegative().optional().meta({ title: "Size" } satisfies OutputSchemaMetaType),
  createdAt: z.string().optional().meta({ title: "Created at" } satisfies OutputSchemaMetaType),
  modifiedAt: z.string().optional().meta({ title: "Modified at" } satisfies OutputSchemaMetaType),
  isFolder: z.boolean().meta({ title: "Is folder" } satisfies OutputSchemaMetaType),
});

export const listFolderOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  entries: z.array(fileOutputSchema).meta({ title: "Entries" } satisfies OutputSchemaMetaType),
  totalCount: z.number().int().nonnegative().optional().meta({ title: "Total count" } satisfies OutputSchemaMetaType),
  offset: z.number().int().nonnegative().meta({ title: "Offset" } satisfies OutputSchemaMetaType),
  limit: z.number().int().positive().meta({ title: "Limit" } satisfies OutputSchemaMetaType),
});

export const searchFilesOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  entries: z.array(fileOutputSchema).meta({ title: "Entries" } satisfies OutputSchemaMetaType),
  totalCount: z.number().int().nonnegative().optional().meta({ title: "Total count" } satisfies OutputSchemaMetaType),
  offset: z.number().int().nonnegative().meta({ title: "Offset" } satisfies OutputSchemaMetaType),
  limit: z.number().int().positive().meta({ title: "Limit" } satisfies OutputSchemaMetaType),
});

export const uploadFileOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  file: fileOutputSchema,
});

export const downloadFileOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  fileId: z.string().meta({ title: "File ID" } satisfies OutputSchemaMetaType),
  mimeType: z.string().optional().meta({ title: "MIME type" } satisfies OutputSchemaMetaType),
  sizeBytes: z.number().int().nonnegative().meta({ title: "Size bytes" } satisfies OutputSchemaMetaType),
  contentBase64: z.string().meta({ title: "Content base64" } satisfies OutputSchemaMetaType),
  contentText: z.string().optional().meta({ title: "Content text" } satisfies OutputSchemaMetaType),
});

export const createSharedLinkOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  itemId: z.string().meta({ title: "Item ID" } satisfies OutputSchemaMetaType),
  url: z.string().url().meta({ title: "Shared URL" } satisfies OutputSchemaMetaType),
  access: z.string().optional().meta({ title: "Access" } satisfies OutputSchemaMetaType),
  canDownload: z.boolean().optional().meta({ title: "Can download" } satisfies OutputSchemaMetaType),
});

export const listCollaborationsOutputSchema = z.object({
  success: z.literal(true).meta({ title: "Success" } satisfies OutputSchemaMetaType),
  collaborations: z.array(z.object({
    id: z.string().optional().meta({ title: "ID" } satisfies OutputSchemaMetaType),
    role: z.string().optional().meta({ title: "Role" } satisfies OutputSchemaMetaType),
    status: z.string().optional().meta({ title: "Status" } satisfies OutputSchemaMetaType),
    userId: z.string().optional().meta({ title: "User ID" } satisfies OutputSchemaMetaType),
    userName: z.string().optional().meta({ title: "User name" } satisfies OutputSchemaMetaType),
    userLogin: z.string().optional().meta({ title: "User login" } satisfies OutputSchemaMetaType),
  })).meta({ title: "Collaborations" } satisfies OutputSchemaMetaType),
  totalCount: z.number().int().nonnegative().optional().meta({ title: "Total count" } satisfies OutputSchemaMetaType),
  offset: z.number().int().nonnegative().meta({ title: "Offset" } satisfies OutputSchemaMetaType),
  limit: z.number().int().positive().meta({ title: "Limit" } satisfies OutputSchemaMetaType),
});

export type BoxSecrets = z.output<typeof boxSecretSchema>;
export type ListFolderInput = z.output<typeof listFolderInputSchema>;
export type SearchFilesInput = z.output<typeof searchFilesInputSchema>;
export type UploadFileInput = z.output<typeof uploadFileInputSchema>;
export type DownloadFileInput = z.output<typeof downloadFileInputSchema>;
export type CreateSharedLinkInput = z.output<typeof createSharedLinkInputSchema>;
export type ListCollaborationsInput = z.output<typeof listCollaborationsInputSchema>;
