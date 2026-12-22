# 曲目别名

`aliases.json` 只维护名称，不参与定数或成绩匹配。按 SEGA 日版曲目 ID（与 Atlas `songId` 对应）存储；`aliases` 中的名称覆盖此 ID 的所有谱面，`charts` 使用 Atlas 的难度枚举（例如 `ULTIMA`）仅覆盖该难度。一个名称可以出现在多个 ID；不要按名称合并曲目。

当前种子：159 ジングルベル，ID 和 ULTIMA 已与 [SEGA 日版曲库](https://chunithm.sega.jp/storage/json/music.json) 核对。Jingle Bells 为原曲英文名；圣诞歌是[社区实用名称](https://www.bilibili.com/list/ml2843613120?bvid=BV1ke411i7Hy&oid=240908258)，黑圣诞由项目用户确认。同曲同曲师的 WORLD’S END 独立 ID 8292 已单独登记曲目级别名，避免自动合并。

- 2035 XL TECHNO -More Dance Remix-：特大（[玩家用例](https://www.bilibili.com/video/BV1bN4y1173P/)）；不适用于原版 XL TECHNO（171）。
- 2427 うたかたのせかいで：泡沫世界（[玩家用例](https://www.bilibili.com/video/BV1e5VUz5EB5/)）。

维护时先核对日版 ID、原名、曲师和难度，再登记来源；同名或 ID 映射歧义先留空。可从经许可的数据生成同结构 JSON，提 PR 审核即可。不覆盖曲库定数，不导入玩家数据。

[落雪](https://maimai.lxns.net/docs/api/chunithm)有公开别名接口，但[使用条款](https://maimai.lxns.net/docs/terms-of-use)未确认整库再分发许可，国服数据也不能直接套日版 ID。[水鱼](https://maimai.diving-fish.com/manual/docs/developer/zh-api-document/)的中二 API 没有查到曲目别名接口；[MU NET](https://mumur.net/) 未查到公开别名数据导出和授权。当前没有抓取或复制这些服务的别名库。

## 曲名搜索词

- `searchTerms` 是按日版 ID 登记的直译或简明检索词，不视为社区别名，也不会出现在详情的「歌曲别名」里。译名以曲库原名为准，避免凭空加外号。
- 搜索索引会从曲名自动抽取汉字，尝试常见的日文汉字／繁体到简体转换，以及移除拉丁曲名中的装饰标点；不改原曲名，不影响成绩匹配或谱面级别名。
