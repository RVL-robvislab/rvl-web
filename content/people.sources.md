# 人物資料來源

查核日期：2026-11-01。

`people.yaml` 由實驗室現行臨時網站轉入（非正式網域）：

- 成員：<https://ntut-rvl.github.io/web/member>（GitHub `ntut-rvl/web` 的 `src/assets/members.json`）
- 前成員：<https://ntut-rvl.github.io/web/past_members>（`src/assets/past_members.json`）
- 教授：<https://ntut-rvl.github.io/web/hueiyung>（`src/views/HueiyungPage.tsx`、`src/assets/images/professor.jpg`）

照片取自同一 repo 的 `public/assets/avatars/`，裁成 480×480 WebP 存於 `public/images/people/<id>.webp`。前成員頁本身不顯示照片，但 repo 裡留有部分前成員照片，依英文名比對後一併帶入；比對不到者不設 `photo`。

轉換規則：

- 校友 `graduated` = 畢業年（民國年 + 1911），`title` = 學位與去向；原資料的論文題目只有中文，未帶入。去向的英文公司名為轉入時補譯。
- 校友依畢業年由新到舊排列。
- 林文文同時是現任助理與 115 年碩士畢業生，列為校友，`title` 註明實驗室助理（schema 沒有助理身分）。
- 外籍成員原資料只有一種寫法的名字，中英文欄位填同一個。
- Syahrul Munir 原 email 為 `t111999406.ntut.org.tw`，推定為 `t111999406@ntut.org.tw`。
