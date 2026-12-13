---
title: "独自ドメインを取得して、自分のポートフォリオサイトを公開する話 in Cloudflare"
date: "2026-12-13"
summary: "ドメイン取得からホスティング、自動デプロイ、HTTPS化までを Cloudflare ひとつにまとめた話をします。"
tags: ["Infrastructure", "Domain", "Cloudflare"]
---

# 独自ドメインを取得して、自分のポートフォリオサイトを公開する話 in Cloudflare

エンジニアとして活動していると、制作物や技術スタックをまとめた自分のポートフォリオサイトを持ちたくなります。

ただ、いざ公開しようとすると「ドメインはA社、DNSはB社、ホスティングはC社」のように管理画面が分散してしまいがちです。そこで今回は、**ドメインの取得（Cloudflare Registrar）から静的サイトのホスティング、HTTPS化までをすべて Cloudflare ひとつで完結させる手順**をまとめます。

---

## 1. なぜすべてを Cloudflare に集約するのか？

ポートフォリオサイトの基盤として Cloudflare を選ぶと、個人開発においてうれしいメリットが揃います。

| メリット | 内容 |
| --- | --- |
| **ドメインが原価（卸値）で買える** | Cloudflare Registrar は手数料を上乗せしない原価販売のため、初年度だけ安くて2年目以降の更新料が跳ね上がる心配がない。WHOIS情報公開代行も無料。 |
| **DNS・SSL設定がワンクリック** | 同じアカウント内でドメインを管理しているため、ネームサーバーの変更作業が不要。独自ドメインを紐づけるだけでDNSレコードとHTTPS証明書が自動発行される。 |
| **無料枠で帯域無制限の高速配信** | 静的サイトであれば転送量制限を気にせずホスティングでき、世界中のエッジサーバーから高速に配信される。 |

ドメイン維持費（`.com` であれば年額10ドル前後）以外のインフラコストを実質ゼロに抑えつつ、管理画面を1箇所に集約できるのが最大の魅力です。

---

## 2. 構築するシステムの全体像

今回は、フロントエンドを **Next.js（静的エクスポート）** で作成し、GitHub へのプッシュをトリガーに自動ビルド・デプロイする構成をとります（※Astro や Vite、素の HTML/CSS でも手順は同じです）。

```text
[ローカル開発環境 (Next.js / TypeScript)]
       │  git push
       ▼
[GitHub リポジトリ]
       │  Webhook 連携
       ▼
[Cloudflare ビルド＆デプロイ環境]
       │  静的ファイル生成 (out/)
       ▼
[Cloudflare エッジネットワーク (CDN)]
       │  独自ドメイン + 自動SSL (example.com)
       ▼
[閲覧者のブラウザ]

```

---

## 3. Cloudflare Registrar で独自ドメインを取得する

まずはポートフォリオの顔となる独自ドメインを取得します。

1. Cloudflare ダッシュボードにログインし、左メニューの **「ドメインの登録（Domain Registration）」→「ドメインを登録」** を開きます。
2. 取得したいドメイン名（例：`example.com`）を入力して検索します。
3. 空きがあれば年額料金（`.com` や `.dev` など TLD ごとに表示）を確認し、購入手続きへ進みます。
4. 連絡先情報（Registrant Information）と支払い方法（クレジットカードまたは PayPal）を入力して確定します。

購入が完了すると、自動的に Cloudflare の **「Webサイト（DNS管理）」** の一覧にそのドメインが追加されます。他社レジストラのようにネームサーバーを書き換える待ち時間は発生しません。

---

## 4. ポートフォリオサイト側の準備（静的エクスポート）

サーバーサイドの常時稼働プロセスを持たない純粋な静的サイトとして出力するため、Next.js の場合は `next.config.ts` に静的エクスポート設定を追加します。

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ビルド時に out/ ディレクトリへ静的HTML/CSS/JSを出力する
  output: "export",
  // 静的エクスポート環境で next/image を使う場合の標準設定
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

```

ローカルでビルドが通ることを確認したら、コードを GitHub のリポジトリ（Public / Private どちらでも可）にプッシュしておきます。

```bash
git init
git add .
git commit -m "Initial portfolio commit"
git remote add origin https://github.com/username/portfolio-site.git
git push -u origin main

```

---

## 5. GitHub連携でサイトをデプロイする

続いて、Cloudflare 側で GitHub リポジトリを連携してサイトを公開します。

1. Cloudflare ダッシュボードの **「Workers & Pages」** を開き、**「作成（Create）」** をクリックします。
2. **「Pages（または Git リポジトリを接続）」** を選択し、GitHub アカウントを認証して対象のリポジトリを選びます。
3. ビルド設定を以下のように入力します。

| 設定項目 | 指定する値（Next.js 静的出力の例） |
| --- | --- |
| **プロジェクト名** | `portfolio-site`（任意） |
| **本番ブランチ** | `main` |
| **フレームワークプリセット** | `Next.js (Static HTML Export)` |
| **ビルドコマンド** | `npm run build`（pnpm の場合は `pnpm build`） |
| **ビルド出力ディレクトリ** | `out` |

設定を保存してデプロイを実行すると、1〜2分ほどでビルドが完了し、`portfolio-site.pages.dev` のような一時URLでサイトが公開されます。今後は `main` ブランチへプッシュするたびに自動で最新の内容へ更新されます。

---

## 6. 独自ドメインの紐づけと正規化

一時URLで表示が確認できたら、ステップ3で取得した独自ドメインを割り当てます。

1. デプロイしたプロジェクトの管理画面から **「カスタムドメイン（Custom domains）」** タブを開きます。
2. **「カスタムドメインを設定（Set up a custom domain）」** をクリックし、取得したドメイン（例：`example.com`）を入力します。
3. ドメインの所有権確認画面が出ますが、同じ Cloudflare アカウント内のドメインであるため、**DNSレコード（CNAME）の追加が自動的に提案**されます。そのまま確定ボタンを押します。

数分で SSL/TLS 証明書の発行が完了し、`[https://example.com](https://example.com)` でポートフォリオサイトにアクセスできるようになります。

### `www` 付きドメインのリダイレクト設定

`[https://www.example.com](https://www.example.com)` でアクセスされた場合にも `[https://example.com](https://example.com)` へ統一したい場合は、カスタムドメインに `[www.example.com](https://www.example.com)` も追加したうえで、Cloudflare の **「ルール（Rules）→ リダイレクトルール」** から `www` なしへ 301 リダイレクトさせる設定を入れておくと URL が綺麗に正規化されます。

---

## 7. 運用して感じたメリット・気をつけたいポイント

実際にこの構成でポートフォリオを運用してみて感じたポイントは以下の通りです。

### 1. ブランチごとのプレビュー環境が自動で作られる

`main` 以外のブランチを作成してプッシュしたり、Pull Request を出したりすると、本番環境とは別の**プレビュー専用URL**が自動発行されます。「新しい実績カードを追加したけれど、スマホ表示が崩れていないか実機で確認したい」といった場面で非常に重宝します。

### 2. セキュリティヘッダやキャッシュ制御は `_headers` ファイルで完結する

静的サイトであっても、クリックジャッキング対策などの HTTP レスポンスヘッダを付与したい場合は、プロジェクトの `public/_headers` にテキストファイルを置くだけで反映されます。

```text
/*
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

```

### 3. パッケージマネージャーのバージョン指定に注意

ローカルで `pnpm` や新しいバージョンの Node.js を使っている場合、Cloudflare 側のデフォルトビルド環境とバージョンがずれてビルドが失敗することがあります。リポジトリのルートに `.node-version`（例：`22`）や `package.json` の `packageManager` フィールドを明記しておくと、ローカルとまったく同じ環境で安定してビルドできます。

---

## 8. おわりに

ドメイン取得からホスティング、自動デプロイ、HTTPS化までを Cloudflare ひとつにまとめたことで、インフラの維持管理に頭を悩ませることなく、ポートフォリオの中身（制作物の追加やデザインの改善）だけに集中できる環境が整いました。

これから自分のサイトを公開しようと考えている方は、ドメインとホスティングを別々に契約する前に、まず Cloudflare で一気通貫させてみるのがおすすめです。