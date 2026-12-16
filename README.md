# CHUNI ATLAS · 中二查分

日版 CHUNITHM 曲库、B30/N20 和本地游玩历史。无需服务端账号。

## 部署与迁移

GitHub Pages 设置为 Deploy from a branch，选择 `main` 和 `/docs`。所有前端链接均按仓库子路径部署。浏览器成绩不会随着域名迁移：请在旧站点「备份」，再在新站点「导入成绩 → 合并 → 确认更新」。不要把个人成绩导出加入 Git。本仓库的 `docs/scores.json` 为空。

本地预览：`python3 -m http.server 8000 -d docs`。运行测试：`node --test tests/*.test.mjs`。

## 数据维护

- [SEGA 日版 JSON](https://chunithm.sega.jp/storage/json/music.json)：歌曲 ID、显示等级、是否当前收录、官方曲绘文件名。它不提供精确定数。日期指日版，不混用国际版或国服。
- [ChuniSupport](https://docs.chunisupport.net/api/songs/) 与 [OTOGE DB](https://github.com/zvuc/otoge-db)：12 月 10 日抓取到的 Mate 末期快照。旧谱显示等级不变的，暂沿用有来源的 Mate 定数；若同一显示等级内发生定数微调，仍待新版源核实。官方确认显示等级已变，但没有确切值的谱，以及没有可靠精确值的新谱，均存 null，不计入 Rating。
- 按歌曲 ID 和难度编号合并，不改旧成绩键。退役谱保留用于查旧成绩，不计入 Mate PLUS。Mate 视图使用 Mate 快照，Mate PLUS 新曲进入 N20，其余进入 B30。旧歌新难度若无明确归属，不按新歌处理。
- `scripts/sync-catalog.py` 接受冻结的 Mate 基线、SEGA JSON、OTOGE DB、ChuniSupport，以及经核实的 Mate PLUS 定数补丁。补丁键为 `歌曲ID:难度编号`，值为 `{"constant":15.2,"source":"https://…"}`。工具校验显示等级，不从等级倒推小数。下一次更新先在单独文件生成并查看差异，再运行测试；不要直接写回历史 Mate 基线。

### 可选成绩同步

默认本地保存，原导入/导出不变。同步页登录后可预览差异，每次手动确认才上传；手机与电脑可在各自浏览器取回同步副本。退出不清空本机历史。“清除本地成绩”只影响本机；再次同步可恢复云端已有成绩。昵称、头像和个人资料不上传。

部署者：在自己的专用 Supabase 项目执行 [atlas-sync.sql](supabase/atlas-sync.sql)，在 [GitHub 登录文档](https://supabase.com/docs/guides/auth/social-sign-in/auth-github)中按步骤注册专用 OAuth 应用并将密钥直接配置到 Supabase GitHub provider；不得授予仓库权限。将 Pages 的 `https://yakumomukari.github.io/chuni-atlas/sync.html` 加入 Auth Redirect URLs。填入 [sync-config.mjs](docs/sync-config.mjs) 中的项目 URL 和 publishable key。OAuth client secret、service-role key 都不能提交到仓库。没有配置时同步不会尝试连接服务。

浏览器 SDK 固定为 npm `@supabase/supabase-js@2.120.0` 的原始 UMD 文件，见 [许可](docs/vendor/supabase-LICENSE)。只在访问已配置的同步页时加载。

### B50 成绩页（dev 预览）

`docs/rating.html` 的 B50 总览显示 B30/N20 均值和地板，可搜曲、切分组、排序，并各展示至多 15 张候补。候补不计入 Rating；原有 PNG、成绩导入/导出和本地数据均保留。

用静态 HTTP 服务器打开本分支的 `docs/rating.html` 即可体验。限时分享须先在**测试** Supabase 实例应用 `supabase/atlas-b50-share.sql` 并在隔离预览环境将登录配置和分享配置（`docs/sync-config.mjs`、`docs/b50-share-config.mjs`）指向同一个测试实例。分享与私有成绩同步分表；登录后手动生成，只包含当前入榜谱面及分数/FC/AJ 和用户自填的别名，不含候补、账号、完整成绩或游玩历史。链接 30 分钟后服务器拒绝读取，已保存的副本无法撤回。没有部署迁移时，不影响其他本地操作。
