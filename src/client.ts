import { Buffer } from "node:buffer";
import type {
  CreateSharedLinkInput,
  DownloadFileInput,
  ListCollaborationsInput,
  ListFolderInput,
  SearchFilesInput,
  UploadFileInput,
} from "./schemas";

export const BOX_API_BASE = "https://api.box.com/2.0";
export const BOX_UPLOAD_BASE = "https://upload.box.com/api/2.0";

type JsonObject = Record<string, unknown>;
type FetchFn = typeof fetch;

type DownloadResult = {
  bytes: Uint8Array;
  mimeType?: string;
};

export class BoxClient {
  private readonly accessToken: string;
  private readonly fetchFn: FetchFn;

  constructor(accessToken: string, fetchFn: FetchFn = fetch) {
    const trimmed = accessToken.trim();
    if (!trimmed) {
      throw new Error("Box accessToken secret is required");
    }
    this.accessToken = trimmed;
    this.fetchFn = fetchFn;
  }

  listFolder(input: ListFolderInput): Promise<JsonObject> {
    const query = new URLSearchParams({
      fields: "id,name,type,parent,size,created_at,modified_at",
      limit: String(input.limit),
      offset: String(input.offset),
    });
    return this.requestJson(`/folders/${encodeURIComponent(input.folderId)}/items?${query}`);
  }

  searchFiles(input: SearchFilesInput): Promise<JsonObject> {
    const query = new URLSearchParams({
      query: input.query,
      fields: "id,name,type,parent,size,created_at,modified_at",
      limit: String(input.limit),
      offset: String(input.offset),
    });
    if (input.ancestorFolderId) query.set("ancestor_folder_ids", input.ancestorFolderId);
    if (input.type !== "all") query.set("type", input.type);
    return this.requestJson(`/search?${query}`);
  }

  async uploadFile(input: UploadFileInput): Promise<JsonObject> {
    const bytes = typeof input.contentText === "string"
      ? Buffer.from(input.contentText, "utf8")
      : Buffer.from(input.contentBase64 ?? "", "base64");
    const form = new FormData();
    form.append("attributes", JSON.stringify({
      name: input.fileName,
      parent: { id: input.parentFolderId },
    }));
    form.append("file", new Blob([bytes], { type: "application/octet-stream" }), input.fileName);
    return this.requestForm(`${BOX_UPLOAD_BASE}/files/content`, form);
  }

  async downloadFile(input: DownloadFileInput): Promise<DownloadResult> {
    const url = new URL(`${BOX_API_BASE}/files/${encodeURIComponent(input.fileId)}/content`);
    const response = await this.fetchFn(url, {
      method: "GET",
      headers: this.authHeaders(),
    });
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!response.ok) {
      throw new Error(`Box API GET /files/${input.fileId}/content failed: ${extractErrorMessage(parseErrorBody(bytes), response.statusText)}`);
    }
    const mimeType = response.headers.get("Content-Type") ?? undefined;
    return mimeType ? { bytes, mimeType } : { bytes };
  }

  createSharedLink(input: CreateSharedLinkInput): Promise<JsonObject> {
    const resource = input.itemType === "file" ? "files" : "folders";
    return this.requestJson(`/${resource}/${encodeURIComponent(input.itemId)}?fields=shared_link`, {
      method: "PUT",
      body: JSON.stringify({
        shared_link: {
          access: input.access,
          permissions: { can_download: input.canDownload },
        },
      }),
    });
  }

  listCollaborations(input: ListCollaborationsInput): Promise<JsonObject> {
    const resource = input.itemType === "file" ? "files" : "folders";
    const query = new URLSearchParams({
      limit: String(input.limit),
      offset: String(input.offset),
    });
    return this.requestJson(`/${resource}/${encodeURIComponent(input.itemId)}/collaborations?${query}`);
  }

  private requestJson(path: string, init: RequestInit = {}): Promise<JsonObject> {
    const url = new URL(`${BOX_API_BASE}${path}`);
    const headers = this.authHeaders({
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers as Record<string, string> | undefined),
    });
    return this.requestJsonInternal(url, { ...init, headers });
  }

  private async requestJsonInternal(url: URL, init: RequestInit): Promise<JsonObject> {
    const response = await this.fetchFn(url, init);
    const text = await response.text();
    const payload = text ? parseJson(text, url.pathname) : {};
    if (!response.ok) {
      throw new Error(`Box API ${init.method ?? "GET"} ${url.pathname} failed: ${extractErrorMessage(payload, response.statusText)}`);
    }
    if (!isObject(payload)) {
      throw new Error(`Box API ${init.method ?? "GET"} ${url.pathname} returned a non-object response`);
    }
    return payload;
  }

  private async requestForm(url: string, form: FormData): Promise<JsonObject> {
    const response = await this.fetchFn(new URL(url), {
      method: "POST",
      headers: this.authHeaders({ Accept: "application/json" }),
      body: form,
    });
    const text = await response.text();
    const payload = text ? parseJson(text, "/files/content") : {};
    if (!response.ok) {
      throw new Error(`Box API POST /files/content failed: ${extractErrorMessage(payload, response.statusText)}`);
    }
    if (!isObject(payload)) {
      throw new Error("Box API POST /files/content returned a non-object response");
    }
    return payload;
  }

  private authHeaders(extra: Record<string, string> = {}): Record<string, string> {
    return {
      Accept: "application/json",
      Authorization: `Bearer ${this.accessToken}`,
      ...extra,
    };
  }
}

export function formatEntry(value: unknown): {
  id?: string;
  name?: string;
  type?: string;
  parentId?: string;
  size?: number;
  createdAt?: string;
  modifiedAt?: string;
  isFolder: boolean;
} {
  if (!isObject(value)) throw new Error("Box entry must be an object");
  const parent = isObject(value.parent) ? value.parent : undefined;
  const output: {
    id?: string;
    name?: string;
    type?: string;
    parentId?: string;
    size?: number;
    createdAt?: string;
    modifiedAt?: string;
    isFolder: boolean;
  } = { isFolder: value.type === "folder" };
  copyString(output, "id", value.id);
  copyString(output, "name", value.name);
  copyString(output, "type", value.type);
  copyString(output, "parentId", parent?.id);
  copyNumber(output, "size", value.size);
  copyString(output, "createdAt", value.created_at);
  copyString(output, "modifiedAt", value.modified_at);
  return output;
}

export function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function isObject(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function copyString(target: JsonObject, key: string, value: unknown): void {
  if (typeof value === "string" && value.length > 0) target[key] = value;
}

function copyNumber(target: JsonObject, key: string, value: unknown): void {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) target[key] = value;
}

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`Invalid JSON from Box ${label}`);
  }
}

function parseErrorBody(bytes: Uint8Array): unknown {
  const text = new TextDecoder().decode(bytes);
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { message: text.slice(0, 500) };
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (isObject(payload)) {
    if (typeof payload.message === "string" && payload.message) return payload.message;
    if (typeof payload.code === "string" && payload.code) return payload.code;
  }
  return fallback || "request failed";
}
