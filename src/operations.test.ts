import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSharedLink,
  downloadFile,
  listCollaborations,
  listFolder,
  searchFiles,
  uploadFile,
} from "./operations";
import { boxSecretSchema, uploadFileInputSchema } from "./schemas";

const secrets = { accessToken: "unit-test-token" };
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const file = {
  id: "123",
  type: "file",
  name: "report.txt",
  parent: { id: "0", type: "folder", name: "All Files" },
  size: 5,
  created_at: "2026-01-01T00:00:00Z",
  modified_at: "2026-01-02T00:00:00Z",
};

beforeEach(() => vi.restoreAllMocks());

describe("Box schemas", () => {
  it("requires a non-empty access token", () => {
    expect(() => boxSecretSchema.parse({ accessToken: "" })).toThrow();
    expect(boxSecretSchema.parse(secrets)).toEqual(secrets);
  });

  it("requires exactly one upload content representation", () => {
    expect(() => uploadFileInputSchema.parse({ parentFolderId: "0", fileName: "a.txt", contentText: "a", contentBase64: "Yg==" })).toThrow(/exactly one/);
    expect(uploadFileInputSchema.parse({ parentFolderId: "0", fileName: "a.txt", contentText: "a" }).contentText).toBe("a");
  });
});

describe("Box operations", () => {
  it("lists a folder and builds the Box fields query", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ entries: [file, { id: "456", type: "folder", name: "Docs", parent: { id: "0" } }], total_count: 2 }));

    await expect(listFolder({ ...secrets, folderId: "0", limit: 25, offset: 50 })).resolves.toEqual({
      success: true,
      entries: [
        { id: "123", name: "report.txt", type: "file", parentId: "0", size: 5, createdAt: "2026-01-01T00:00:00Z", modifiedAt: "2026-01-02T00:00:00Z", isFolder: false },
        { id: "456", name: "Docs", type: "folder", parentId: "0", isFolder: true },
      ],
      totalCount: 2,
      offset: 50,
      limit: 25,
    });

    const [request, init] = fetchMock.mock.calls[0]!;
    const url = new URL(String(request));
    expect(url.origin + url.pathname).toBe("https://api.box.com/2.0/folders/0/items");
    expect(url.searchParams.get("limit")).toBe("25");
    expect(url.searchParams.get("offset")).toBe("50");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer unit-test-token", Accept: "application/json" });
  });

  it("searches with an ancestor and type filter", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ entries: [file], total_count: 1 }));
    await expect(searchFiles({ ...secrets, query: "report", ancestorFolderId: "99", type: "file", limit: 10, offset: 0 })).resolves.toMatchObject({ success: true, entries: [{ id: "123", isFolder: false }], totalCount: 1 });
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.pathname).toBe("/2.0/search");
    expect(url.searchParams.get("query")).toBe("report");
    expect(url.searchParams.get("ancestor_folder_ids")).toBe("99");
    expect(url.searchParams.get("type")).toBe("file");
  });

  it("builds a multipart upload request", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ entries: [file] }));
    await expect(uploadFile({ ...secrets, parentFolderId: "0", fileName: "report.txt", contentText: "hello", contentBase64: null })).resolves.toMatchObject({ success: true, file: { name: "report.txt" } });
    const [request, init] = fetchMock.mock.calls[0]!;
    expect(String(request)).toBe("https://upload.box.com/api/2.0/files/content");
    expect(init?.headers).toMatchObject({ Authorization: "Bearer unit-test-token" });
    const body = init?.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(JSON.parse(String(body.get("attributes")))).toEqual({ name: "report.txt", parent: { id: "0" } });
    expect(new TextDecoder().decode(await (body.get("file") as Blob).arrayBuffer())).toBe("hello");
  });

  it("downloads bytes and optionally decodes text", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(new TextEncoder().encode("hello"), { status: 200, headers: { "Content-Type": "text/plain" } }));
    await expect(downloadFile({ ...secrets, fileId: "123", decodeText: true })).resolves.toEqual({ success: true, fileId: "123", mimeType: "text/plain", sizeBytes: 5, contentBase64: "aGVsbG8=", contentText: "hello" });
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("https://api.box.com/2.0/files/123/content");
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({ Authorization: "Bearer unit-test-token" });
  });

  it("creates a shared link and lists collaborations", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ shared_link: { url: "https://app.box.com/s/example", access: "open", permissions: { can_download: true } } }))
      .mockResolvedValueOnce(json({ entries: [{ id: "c1", role: "editor", status: "accepted", accessible_by: { id: "u1", name: "Ada", login: "ada@example.com" } }], total_count: 1 }));

    await expect(createSharedLink({ ...secrets, itemType: "file", itemId: "123", access: "open", canDownload: true })).resolves.toEqual({ success: true, itemId: "123", url: "https://app.box.com/s/example", access: "open", canDownload: true });
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({ shared_link: { access: "open", permissions: { can_download: true } } });

    await expect(listCollaborations({ ...secrets, itemType: "file", itemId: "123", limit: 20, offset: 0 })).resolves.toEqual({ success: true, collaborations: [{ id: "c1", role: "editor", status: "accepted", userId: "u1", userName: "Ada", userLogin: "ada@example.com" }], totalCount: 1, offset: 0, limit: 20 });
    expect(new URL(String(fetchMock.mock.calls[1]?.[0])).pathname).toBe("/2.0/files/123/collaborations");
  });

  it("surfaces API errors without exposing the token", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ message: "Not authorized" }, 401));
    await expect(searchFiles({ ...secrets, query: "secret", ancestorFolderId: null, type: "all", limit: 10, offset: 0 })).rejects.toThrow(/Not authorized/);
    await expect(searchFiles({ ...secrets, query: "secret", ancestorFolderId: null, type: "all", limit: 10, offset: 0 })).rejects.not.toThrow(/unit-test-token/);
  });
});
