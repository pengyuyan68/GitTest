# Xshell 与鸿蒙 ClashBox 操作指南

本目录汇总 Xshell 远程登录、SSH 端口转发，以及 HarmonyOS NEXT 上的 ClashBox 安装、配置和排障步骤。

- [阅读图文 PDF](Xshell与鸿蒙ClashBox操作指南.pdf)。共 6 页，包含 5 张截图和原始资料链接。
- [下载离线 ZIP](鸿蒙VPN操作指南.zip)。解压后可以阅读 PDF，也可以在浏览器打开 `操作指南.html`。HTML 引用同目录下的 `images/`。
- [查看 HTML 源文件](操作指南.html)和[截图目录](images/)。

## 快速索引

| 主题 | 操作要点 |
|---|---|
| Xshell 登录 | 新建 SSH 会话，填服务器地址、SSH 端口和远程账号。首次连接时核对主机指纹。 |
| 私有前端页面 | 示例使用服务器的 `3001` 作为应用端口，电脑的 `18080` 作为本地转发入口。在 Xshell 会话中填写实际的 SSH 端口。 |
| ClashBox 安装 | 首先检查设备上的应用市场。通过 GitHub 侧载时，指南使用上游 1.7.4 的未签名 HAP，涵盖下载校验、设备签名、安装和导入配置。 |
| 常见故障 | 从设备识别、签名、订阅解析、VPN 授权和后台断流几个阶段逐项检查。 |

## 核验与截图来源

| 截图 | 证据与范围 |
|---|---|
| [Xshell 认证窗口](images/xshell-auth.png) | 裁切自 [NetSarang 官方手册第 12 页](https://cdn.netsarang.net/docs/Xshell8_manual.pdf#page=12)。 |
| [SSH 转发测试输出](images/ssh-test.png) | 隔离环境使用 OpenSSH。SSH 端口为 `2222`，网页服务监听 `3001`，本地通过 `18080` 访问返回 HTTP 200。 |
| [ClashBox 发布资产](images/release.png) | 来自 [1.7.4 上游发布页](https://github.com/xiaobaigroup/ClashBox/releases/tag/1.7.4)。下载文件的 SHA-256 与 [GitHub 资产元数据](https://api.github.com/repos/xiaobaigroup/ClashBox/releases/tags/1.7.4) 一致。 |
| [配置页入口](images/clash-config.png) | 裁切自 [Issue #187](https://github.com/xiaobaigroup/ClashBox/issues/187) 中的公开真机截图。 |
| [配置解析报错](images/clash-error.png) | 裁切自 [Issue #183](https://github.com/xiaobaigroup/ClashBox/issues/183) 中的公开真机截图。 |

SSH 本地转发已实测。鸿蒙真机的签名与安装步骤依据[上游说明](https://github.com/xiaobaigroup/ClashBox)和[公开设备实录](https://github.com/XFX-939/harmonyos-clashbox-guide)整理。
