# jdk-070

```sh
npm ci
npm run dev
```

浏览器访问 http://127.0.0.1:8070 （Docker）或 Vite 提示的本地端口（默认 5173）。

```sh
docker compose up --build
```

## 两个页面

- `index.html` —— 折返邮路：三车道莫比乌斯环带行走、单向风闸与邮筒朝向投递、路线回看。
- `parcel.html` —— 积木邮包 · 两层试装比较台：两种初装方案（软包垫底 / 硬梁垫底）×
  核对短路线与主邮路的逐帧承重核算、接缝翻面后的首次压坏核对、当前露出层卸包序列、
  装车原始承重面回看与四组合交付总览。

## 积木邮包核算

```sh
npm run parcel:check
```

运行 `scripts/parcel-check.ts`（Node ≥ 22.6，类型擦除），打印四组合完整核算并断言：
短路线第一次翻面之前全部安全、首次翻面后 `B 蓝梁块` 因反面（上限 4）承受 C 的重量 5 而成为
首次压坏包；方案甲交付 1/2（仅 C），方案乙交付 2/2（B、C 全达）。
实例数据在 `src/parcel/scenario.ts`，核算引擎在 `src/parcel/engine.ts`（数据驱动，可替换为真实清单）。

其他命令：`npm run typecheck`、`npm run build`（双页构建到 `dist/`）。
完整说明见 `PARCEL-REPORT.md`。
