# Box FastGPT 插件

将 Box 的企业文件搜索、目录浏览、上传、下载、共享链接和协作权限查询能力接入 FastGPT。

## 工具

- `listFolder`：列出 Box 文件夹内容，支持分页。
- `searchFiles`：按关键词搜索文件和文件夹，可限定父目录。
- `uploadFile`：上传 UTF-8 文本或 base64 文件内容。
- `downloadFile`：下载文件并返回 base64，可选返回 UTF-8 文本。
- `createSharedLink`：为文件或文件夹创建/更新共享链接并控制下载权限。
- `listCollaborations`：查询文件或文件夹的协作者、角色和状态。

## Secret 与权限

配置插件 secret：

- `accessToken`：Box OAuth 2.0 access token。请在 Box Developer Console 创建应用，并按最小权限原则授予 scopes；不要把 token 放进输入参数、README、测试、`.env` 或 Git 历史。

插件固定调用 `api.box.com` 与 `upload.box.com`，不接受用户输入的 endpoint。上传和下载内容通过 base64 或文本字段传递，建议对文件大小设置合理限制。

## 本地开发

```bash
pnpm install --ignore-workspace
pnpm run type-check
pnpm test
pnpm build
pnpm check
pnpm run pack
```

`pnpm run pack` 会生成 `fastgpt-plugin-box.pkg`。测试使用 mock fetch 覆盖请求构造、认证头、multipart 上传、响应解析、二进制内容和错误路径；当前环境没有 Box 凭证，因此未执行真实 Box API 集成测试。
