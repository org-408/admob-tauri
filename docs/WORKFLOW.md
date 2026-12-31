# 作業の流れ（ブランチ・PR・Issue）

> workflow-kit の型 common のひな形から作った。この PJ に合わせて直してよい（このファイルは PJ のもの）。
> 対象: この repo で作業するすべての Claude セッションと人。

## 1. ブランチ
- 作業の前に `git fetch origin` し、統合点（`develop`）から切る
- 1 つのまとまり = 1 ブランチ = 1 PR。名前は `feature/T<Issue 番号>-<説明>`・`fix/<説明>`・`docs/<説明>`
- Claude Code の worktree（`.claude/worktrees/<名前>`）はそのまま使ってよい
- マージしたらブランチを消す

## 2. コミット
- Issue に結び付く変更は番号を書く: 終わらせるなら `Closes #n`、途中なら `Refs #n`
- タスク番号は Issue 番号を使う（連番を手で振ると、並行のセッションとぶつかる）

## 3. PR
- 本文は英語。Summary・Changes・Issue・Test plan の型で書く。マージは merge commit（`gh pr merge <n> --merge`）
- CI が緑なら、Claude のセッションがマージまで進める
- 次のときは本文の頭に `**REVIEW NEEDED**: <何を見てほしいか>` と書き、人に任せる（workflow-kit の release-gate が、マージの前に聞く）
  - 認証・課金・データの形・外部サービスとのつなぎ方を変える
  - 後から変えにくいもの（保存の形・公開の名前・ID）

## 4. 重い変更は、決める紙を先に
- 認証・課金・データの形・外部サービス連携・方向性が変わるもの、PR が 3 本以上になりそうなものは、Issue を立て、決定をもらってから作る（`/decide`）
- 段階が 3 つ以上なら、段階ごとに子 Issue（sub-issue）を立て、PR の本文に `Closes #<子 Issue>` を書く。進捗の状態は Issue・PR の 1 か所にだけ持ち、表・図・ROADMAP に「済」と手で書かない。GitHub Projects を使うなら Board・Roadmap に載せる（「PR をマージしたら Done」の自動化は既定でオン）

## 5. 本番・配布
- 版は `v0.x.y`。`Cargo.toml`・`package.json`・Swift と Kotlin の版を同じにする（`apiParity` が見る）。マージ後、マージしたセッションがこの機械で `scripts/tag.sh` を打ち、origin/develop の先頭に annotated tag `v<版>` を付ける（2026-12-16 から。GitHub Actions の `auto-tag.yml` は従量課金を止めたので使わない。ファイルだけ残して、push では動かないようにしてある）
- 上流の移植で上がった版は、人の手なしで公開まで進む（2026-12-31 ユーザーの決定）。org-408/writer-server が印を打ったあと `release.yml` を `publish=true` で始め、結果をメールで知らせる。落ちたら PR にも理由とやり直し方を書く
- 手で上げた版を出すとき（毎回ユーザーの OK を取る。同じ版は消せない・上書きできない）:
  1. 印を打つ前に、この機械で `cargo publish --workspace --dry-run`。梱包した中身だけで組み立つかを見る（公開用のワークフローは組み立てをしない）
  2. 印を打ったら空打ち: `gh workflow run release.yml -R org-408/admob-tauri -f tag=v<版>`
  3. 公開: 同じ命令に `-f publish=true` を足す。もう出ている分は飛ばすので、途中で落ちたらもう一度打てばよい
- `.github/workflows/release.yml` は Trusted Publishing で出す（トークンを置かない・パスキーの承認が要らない）。試験はしない。2026-12-16 に止めたのは CI で、公開の仕事は対象の外。admob-tauri・purchases-tauri・firebase-tauri で同じ中身なので、直すときは 3 つ一緒に
- **初回だけ、登録がまだ要る（2026-12-31 の時点で未登録）**。npm は登録してから 2 日以内に 1 回公開しないと無効になるので、次の版が出たときに行う。登録が無いあいだは、自動の公開は crates.io の鍵を取る段で止まり、何も出ない。登録したら下の 3 を打つ。値はどれも Owner `org-408`・Repository `admob-tauri`・Workflow `release.yml`・Environment は空
  - npm（`admob-tauri`）: パッケージの Settings → Trusted publishing。Allowed actions で `npm publish` も選ぶ（既定は段階公開だけで、そのままだと落ちる）。本人のパスキーの承認が要る
  - crates.io（`admob-tauri`）: クレートの Settings → Trusted Publishing
  - 登録が済んで 1 回出せたら、この項目を書き直す。登録の前に出すときは、印を取り出して `cargo publish -p <クレート>`・`npm publish -w <パッケージ>`（npm は 1 つずつパスキーの承認）
- パッケージに入る `crates/admob-tauri/README.md`・`LICENSE` は、ルートの写し。ルートを直したら写す（`__tests__/packaging.test.ts` が見る）。README のリンクは絶対 URL で書く
