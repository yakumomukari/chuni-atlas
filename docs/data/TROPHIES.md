# 称号图鉴维护
- 截至 2026-12-31 抓取的 [AquaDX 公开道具表](https://aquadx.net/d/chu3/00/all-items.json) `trophy` 共 8,609 个编号（含 99996 从收藏随机），其中 8,608 个普通编号。AquaDX 服务目前文档支持 Mate，不能把此快照视作日版 Mate PLUS 完整目录。原名与数值样式保留，不合并同名不同 ID；不从玩家存档推测缺失名称。
- `trophies.json` 的 `rows` 为 [ID, 日文原名, 原始 style]；`styles` 为分类与 CSS 渲染键，`overrides` 为按 ID 补充的独立字段（译名、获取方式、来源等）。新增资源从经核实的静态道具表合并；未知字段留空。99996 不是普通可收集称号。
- [AquaDX 的 CHUNI 设置代码](https://github.com/MewoLab/AquaDX/blob/7fcf0aaa123a075e0d50252dea9d1e99b434e70a/AquaNet/src/components/settings/ChuniSettings.svelte) 明确 itemKind 3/4/5 分别主称号及两副称号，userData 中 `trophyId` / `trophyIdSub1` / `trophyIdSub2`。持有去重按称号编号，有效记录才计入，装备槽独立保存，-1 表示未装备。图鉴只读，不访问 MuNET 服务器，不修改或输出存档；未知持有/装备编号保留在本地。
- [日版称号 Wiki 分类](https://wikiwiki.jp/chunithmwiki/称号一覧上部)、[乐曲称号](https://wikiwiki.jp/chunithmwiki/楽曲プレイ称号一覧) 支持曲名 EXP/MAS/ULT AJ 和角色 RANK 150/200、KoP 分类规则；这些明确规则和少量按 ID 核实的非通用条件提供获取方式。未核实独立条件显示“待核实”，已下架曲及历史称号未确认当前可获取性。
- 稀有度样式按可核实原始编号分别渲染常规色与特殊色，CSS 近似，非原版像素素材。无法核实的特殊子样式使用中性/系列配色，不宣称已还原原图。
- 新类别只需要追加 `CUSTOMIZATION_KINDS` 登记持有键和装备槽、补静态数据源，再在 `customize.mjs` 的 configs 注册 extract/card/detail/分页参数。公共导入、持有、过滤、分页及玩家数据读取复用。不新增在线修改装备或直接提交游戏存档的接口。
