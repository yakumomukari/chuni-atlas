# 名牌图鉴维护
- 2026-12-31 [AquaDX 公开道具表](https://aquadx.net/d/chu3/00/all-items.json) 中 namePlate 851 个编号，其中 850 个常规名牌，99996 从收藏随机独立处理；目录不保证覆盖最新 Mate PLUS。
- [落雪公开名牌素材](https://maimai.lxns.net/docs/api/chunithm) 使用 /plate/{id}.png；抽检 ID 1、2、10、41016 均返回真实 576×228 PNG。遵守资源访问频率限制，使用分页与懒加载，不批量复制图片、不生成替代图；加载失败显示素材暂缺。
- [日版名牌 Wiki](https://wikiwiki.jp/chunithmwiki/ネームプレート) 可确认 34 个目录内的获取条件及 14 个已知但未确认编号的名牌；待匹配记录不计入进度，原始资料源保留。不猜测首次版本、具体未核实条件或当前可取得资格。
- 持有记录 itemKind 1，装备 userData.nameplateId；来源 [AquaDX 设置代码](https://github.com/MewoLab/AquaDX/blob/7fcf0aaa123a075e0d50252dea9d1e99b434e70a/AquaNet/src/components/settings/ChuniSettings.svelte)。仅有效且库存大于0记录计入。未知 ID 保留，未导入完整存档不显示锁定。
- 本地存档编辑器添加名牌装备槽，仍严格只允许已持有名牌，按原 JSON 数值 token 精确替换 nameplateId。原文件、成绩、其他装备字段、库存及云端同步不变；无需上传原始存档。
