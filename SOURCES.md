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
