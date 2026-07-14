import { Buffer } from "node:buffer";
import { BoxClient, formatEntry, isObject, readString } from "./client";
import type {
  BoxSecrets,
  CreateSharedLinkInput,
  DownloadFileInput,
  ListCollaborationsInput,
  ListFolderInput,
  SearchFilesInput,
  UploadFileInput,
} from "./schemas";

type WithSecrets<T> = T & BoxSecrets;

type FileEntry = ReturnType<typeof formatEntry>;

export async function listFolder(input: WithSecrets<ListFolderInput>) {
  const payload = await new BoxClient(input.accessToken).listFolder(input);
  return {
    success: true as const,
    entries: readEntries(payload.entries),
    ...(readNonNegativeNumber(payload.total_count) !== undefined ? { totalCount: payload.total_count as number } : {}),
    offset: input.offset,
    limit: input.limit,
  };
}

export async function searchFiles(input: WithSecrets<SearchFilesInput>) {
  const payload = await new BoxClient(input.accessToken).searchFiles(input);
  return {
    success: true as const,
    entries: readEntries(payload.entries),
    ...(readNonNegativeNumber(payload.total_count) !== undefined ? { totalCount: payload.total_count as number } : {}),
    offset: input.offset,
    limit: input.limit,
  };
}

export async function uploadFile(input: WithSecrets<UploadFileInput>) {
  const payload = await new BoxClient(input.accessToken).uploadFile(input);
  const entries = Array.isArray(payload.entries) ? payload.entries : [];
  const entry = entries[0];
  if (!entry) throw new Error("Box upload response is missing the uploaded file");
  return { success: true as const, file: formatEntry(entry) };
}

export async function downloadFile(input: WithSecrets<DownloadFileInput>) {
  const result = await new BoxClient(input.accessToken).downloadFile(input);
  const contentBase64 = Buffer.from(result.bytes).toString("base64");
  const text = input.decodeText ? new TextDecoder("utf-8", { fatal: true }).decode(result.bytes) : undefined;
  return {
    success: true as const,
    fileId: input.fileId,
    ...(result.mimeType ? { mimeType: result.mimeType } : {}),
    sizeBytes: result.bytes.byteLength,
    contentBase64,
    ...(text !== undefined ? { contentText: text } : {}),
  };
}

export async function createSharedLink(input: WithSecrets<CreateSharedLinkInput>) {
  const payload = await new BoxClient(input.accessToken).createSharedLink(input);
  const link = isObject(payload.shared_link) ? payload.shared_link : undefined;
  const url = readString(link?.url);
  if (!url) throw new Error("Box shared-link response is missing url");
  const permissions = isObject(link?.permissions) ? link.permissions : undefined;
  const access = readString(link?.access);
  return {
    success: true as const,
    itemId: input.itemId,
    url,
    ...(access ? { access } : {}),
    ...(typeof permissions?.can_download === "boolean" ? { canDownload: permissions.can_download } : {}),
  };
}

export async function listCollaborations(input: WithSecrets<ListCollaborationsInput>) {
  const payload = await new BoxClient(input.accessToken).listCollaborations(input);
  const raw = Array.isArray(payload.entries) ? payload.entries : [];
  return {
    success: true as const,
    collaborations: raw.map(formatCollaboration),
    ...(readNonNegativeNumber(payload.total_count) !== undefined ? { totalCount: payload.total_count as number } : {}),
    offset: input.offset,
    limit: input.limit,
  };
}

function readEntries(value: unknown): FileEntry[] {
  if (!Array.isArray(value)) return [];
  return value.map(formatEntry);
}

function readNonNegativeNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : undefined;
}

function formatCollaboration(value: unknown) {
  if (!isObject(value)) throw new Error("Box collaboration must be an object");
  const user = isObject(value.accessible_by) ? value.accessible_by : undefined;
  const userId = readString(user?.id);
  const userName = readString(user?.name);
  const userLogin = readString(user?.login);
  return {
    ...(readString(value.id) ? { id: value.id as string } : {}),
    ...(readString(value.role) ? { role: value.role as string } : {}),
    ...(readString(value.status) ? { status: value.status as string } : {}),
    ...(userId ? { userId } : {}),
    ...(userName ? { userName } : {}),
    ...(userLogin ? { userLogin } : {}),
  };
}
