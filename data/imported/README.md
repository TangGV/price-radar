# 导入文件

`PRICE_DATA_SOURCE=file` 时，进程读取 `PRICE_DATA_IMPORT_PATH`。没设置时默认是 `data/imported/latest.json`。

这个文件不在仓库里。它可能含有论坛摘录，不要把真实运行结果提交上来。`example-signals-only.json` 只演示形状：三条合成线索，四个价格模块都是空的。

```bash
npx tsx scripts/map-lead-scraper.ts \
  --topics src/lib/fixtures/lead-scraper/topics.csv \
  --comments src/lib/fixtures/lead-scraper/comments.csv \
  --collected-at 2026-11-30T11:45:00Z \
  --out data/imported/latest.json

PRICE_DATA_SOURCE=file npm run dev
```

空的价格模块会退回 `data/fixtures/`，页面继续标 SAMPLE。线索出现在 `GET /api/v1/signals` 和「论坛线索」页，不进入最低价。

文件不存在，或把 `sample: false` 写在 `example.com` 链接上，接口会报配置错误，不会悄悄拿夹具冒充官方价。

契约见 [docs/DATA_SOURCES.md](../../docs/DATA_SOURCES.md)。
