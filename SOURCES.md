# 来源与许可索引

本文件用于记录 `meme` 子仓的外部参考来源、固定采用点与许可文件。历史采用点仅代表对应范围的基线，不代表已同步上游全部后续提交。

## 主要参考来源

- **主仓基线**：基于 ClarityJS 的 [清语表情](https://github.com/ClarityJS/meme-plugin) 及 [chinoyui 续维护版本](https://github.com/chinoyui/meme-plugin/tree/39d3bd52daa4ad53d3b1586282cc1825bb66b996)，保留 Git 历史、原署名与 [GPL-3.0 许可](LICENSE)。
- **内置模板**：参考 [MemeCrafters 原版](https://github.com/MemeCrafters/meme-generator) 与 [Rust 版 v0.2.3](https://github.com/MemeCrafters/meme-generator-rs/tree/v0.2.3)，保留 [MIT 许可与作者署名](LICENSE-MemeCrafters)。
- **头像框素材**：沿用 [anyliew 的素材与原构图](https://github.com/anyliew/meme_emoji/tree/33bf418ac2ccd416be70faf9a13e97befb7703a8)。
- **其他许可**：[LICENSE-Tudou](LICENSE-Tudou)。

- 已采用·原生绘图：尾巴旋转为本仓新原创的蓝色尾巴绘图，随本仓GPL-3.0发布。
- 已采用·生成插画：奶龙扔雪球使用OpenAI imagegen新生成的四姿态插画并通过content digest绑定本仓，随本仓GPL-3.0发布（记录于resources/original-animations.json），角色本身不宣称由本项目原创。
- 仅参考：[F28 deekseep_rotate](https://github.com/anyliew/meme_emoji/tree/0b34b3b42115dcaae91b573bcbe86ac835e81c75/emoji/deekseep_rotate)与[F29 nailoong_snowballs](https://github.com/anyliew/meme_emoji/tree/1f1e332f9b3de3a5a9dae3e807bb95936acbc319/emoji/nailoong_snowballs)仅用于功能命名与节奏参考；上游根LICENSE为MeetWq署名MIT，但其README注明图片源于互联网且限制商用，因未核得原PNG独立授权，本次未采用这些PNG。

详细说明见 [README.md](README.md)。

## 内置字体资源

- **Noto Color Emoji**：当前采用稳定 2D 版 `2.057`（发布 tag `v2026-09-24-unicode18_0`），固定提交 `e20cbc2bbec1926686be9f9bee7d1d2cfa1fea0e`，实际路径 `2D/fonts/NotoColorEmoji.ttf`，原来源 `https://github.com/googlefonts/noto-emoji`；保持 2D CBDT/CBLC 风格与 109ppem、无旧码位移除，保留既有版权与 `SIL OFL 1.1` 许可。历史保留：旧版 `2.047` 实际由 `MemeCrafters/meme-generator-rs@9c0607407675a2a92d4d24b5fbbeaf0cc119db67/resources/fonts/NotoColorEmoji.ttf` 输送，其内部 `6c211821` 仅为构建源码标识（build revision），并非实际二进制采用提交。
- **霞鹜文楷 Lite Regular**：当前采用预发布版 `v1.531-beta.1`（非正式 `1.531`），固定提交 `73d9d19833980238d3f3d26d478d7169d621a142`，实际路径 `fonts/TTF/LXGWWenKaiLite-Regular.ttf`，原来源 `https://github.com/lxgw/LxgwWenKai-Lite`；保留原 family/Regular 样式与既有 `SIL OFL 1.1` 许可，无旧码位移除，补充 22 个码位及字形/字宽修正。历史保留：旧固定提交 `f87f49eb22d8c87d48982c2a19414e21a0b3ce0b` 及旧字体文件。
- **Fusion Pixel**：实际发布 tag 为 `2026.11.10`（无 `v` 前缀）；仅修复原分发 URL 错误，字体与四项许可内容均未变更，不算字形升级。

本目录中，`Memes02/meme-generator` 仅作为历史聚合出处记录，而 `anyliew/crazy_emoji` 作为 canonical 原始素材仓用于持续追踪（二者在当前已核对模板范围内对应，但并不意味着 GitHub 上 `fork=false` 即不存在手动镜像关系，亦不暗示两个仓库整个 `HEAD` 处于同步等价状态）。其中 `big_do` 存在必要差异，未证与原 `crazy_emoji` 仓等价，仍固定追溯至 `Memes02` 提交。上述追踪仅限定于当前已收录的模板素材范围，所有版权归属及原仓 README 中的网络图片非商用等限制声明均予以保留，不作任何许可范围的扩大或变更。
