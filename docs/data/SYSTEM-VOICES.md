# 系统语音数据（JP Mate PLUS）
- 2026-12-31：AquaDX 公开静态道具表 https://aquadx.net/d/chu3/00/all-items.json 中 `systemVoice` 的 66 个普通 ID；`chara` 独立索引按 NFKC 和完整名称匹配。魔法使いアルテラ依据日版 Wiki 的角色链接对应ハイパーネットゲーマーアルテラ (6370)，非语音编号。
- 99996 是随机收藏模式，独立保存，不计入数量。
- [声优、系列、获取方式](https://wikiwiki.jp/chunithmwiki/システムボイス)；[旧版决斗记录](https://wikiwiki.jp/chunithmwiki/開催終了したデュエル(~PARADISE%20LOST)) 与 [决斗记录](https://wikiwiki.jp/chunithmwiki/チュウニズムデュエル)。ID 62/63–65 也对照 SEGA 官方活动公告；新语音对照官方数字活动及 Mate PLUS 登录挑战公告。中文显示名为已有文字的简化或可辨认译写，不声称官方译名；无法明确译写者留空。
- 5 项待补：ロト・トゥエルヴ、カイナン・メルヴィアス、覚醒者バシアン、バテシバ・アヒトフェル、蛇狩 あこ。Wiki 列出对应语音，但公开静态道具表没有 ID；不猜测编号或以最大编号为总数，不纳入持有率。蛇狩あこ亲密度要求未明确，显示待核实。
- 角色图：落雪公开资源文档 https://maimai.lxns.net/docs/api/chunithm （/character/{character_id}.png，懒加载，71 个真实角色图标 URL 的 HEAD 返回 200 image/png）；SEGA https://chunithm.sega.jp/storage/json/chara.json 完整名称匹配官方立绘 URL（69 项返回 200，其中部分 Content-Type 为 binary/octet-stream；2 项无官方立绘映射，回退真实头像）。不镜像、打包或生成角色素材；所有图像属于对应权利方，外链失效显示缺图，不以其他角色补位。
- 玩家数据只在现有本地成绩文档内新增 player_customization 字段。原始存档不修改。只保留读入的 kind/id/valid/stock 与装备 ID，不保留 userId/user；不同玩家不继承旧收藏。云端仍仅同步原有成绩/游玩记录。未导入完整 `userItemList` 时不推断未解锁。
