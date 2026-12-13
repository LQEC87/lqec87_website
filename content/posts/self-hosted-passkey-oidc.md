---
title: "自宅サーバー環境にパスキー専用のOIDC認証基盤（Pocket ID）を導入する"
date: "2026-12-02"
summary: "セルフホスト環境の各サービスにパスワードレスSSOを統合した構成記録です。"
tags: ["Infrastructure", "Security", "Docker"]
---

# 自宅サーバー環境にパスキー専用のOIDC認証基盤（Pocket ID）を導入する

自宅サーバー（Homelab）でセルフホストするサービスが増えてくると、避けて通れないのが「サービスごとにID・パスワードが乱立する問題」です。

認証基盤（IdP）を一元化しようと思い立つと、定番の **Keycloak** や **Authentik** が候補に挙がります。しかし、これらは多機能である反面、メモリ消費量が大きく設定項目も膨大で、個人規模の自宅サーバーにはオーバースペックになりがちです。また、「どうせ新しく認証基盤を作るなら、パスワード認証そのものを廃止してパスキー（Passkey / WebAuthn）だけに振り切りたい」というニーズもあります。

そこで今回は、軽量かつパスキー専用に設計されたセルフホスト向けOIDCプロバイダ **「Pocket ID」** を自宅サーバー環境に導入し、各種セルフホストアプリとシングルサインオン（SSO）連携する手順をまとめます。

---

## 1. Pocket ID とは？なぜ選んだのか

**Pocket ID** は、Go言語とSvelteKitで開発されているオープンソースのOIDC（OpenID Connect）プロバイダです。最大の特徴は、**従来のパスワード認証を一切持たず、パスキー認証のみに特化している点**です。

| 比較項目 | Pocket ID | Authentik | Keycloak |
| --- | --- | --- | --- |
| **認証方式** | **パスキー専用** | パスワード / MFA / パスキー等 | パスワード / MFA / パスキー等 |
| **データベース** | **SQLite**（PostgreSQLも可） | PostgreSQL + Redis 必須 | PostgreSQL / MySQL 必須 |
| **コンテナ数** | **1つで完結** | 複数（Server / Worker / DB / Cache） | 2つ（App / DB） |
| **メモリ消費量** | **数十MB程度** | 1GB〜2GB以上 | 1GB〜2GB以上 |
| **導入・運用コスト** | 非常に低い | 中〜高 | 高 |

自宅サーバー用途において、Pocket IDには以下の明確なメリットがあります。

* **パスワード漏洩・総当たり攻撃の心配がない**：データベース上にパスワードハッシュが存在しないため、クレデンシャルスタッフィング攻撃の対象になりません。
* **圧倒的なリソース効率**：SQLite単体で動作し、待機時のメモリ使用量も数十MBに収まるため、LXCコンテナや小型のミニPCでも軽快に動作します。
* **シンプルな管理画面**：OIDCクライアントの追加とユーザー・パスキーの管理に機能が絞られており、迷う余地がありません。

---

## 2. システム構成と前提条件

WebAuthn（パスキー）の仕様上、Pocket IDを運用するには以下の前提条件を満たす必要があります。

1. **独自ドメインの所有**：パスキーはドメイン（RP ID）に紐づくため、IPアドレス直打ち（`[http://192.168.](http://192.168.)x.x`）では動作しません。
2. **HTTPS通信（SSL/TLS証明書）**：ブラウザのWebAuthn APIはセキュアコンテキスト（HTTPS）を必須とします。

今回は、既存の自宅サーバー環境にあるリバースプロキシ（Nginx Proxy Manager、Caddy、Traefikなど）の配下に Pocket ID コンテナを配置する構成をとります。

```text
[クライアント (ブラウザ / スマホ)]
       │  HTTPS (auth.example.com)
       ▼
[リバースプロキシ (Nginx Proxy Manager / Caddy 等)]
       │  HTTP (内部ネットワーク: ポート 1411)
       ▼
[Pocket ID コンテナ (SQLite 永続化)]
       ▲
       │  OIDC 認証連携
[セルフホストアプリ (Forgejo / Immich / Open WebUI 等)]

```

---

## 3. Docker Compose によるデプロイ手順

作業用ディレクトリを作成し、`docker-compose.yml` と環境変数ファイル `.env` を用意します。

### 暗号化キーの生成

データベース内の機密情報（OIDCクライアントシークレットなど）を暗号化するためのキーを生成します。

```bash
openssl rand -base64 32

```

### `.env` の作成

```dotenv
# 公開するURL（末尾のスラッシュは不要）
APP_URL=https://auth.example.com

# 上記コマンドで生成した32バイトのランダム文字列
ENCRYPTION_KEY=ここに生成した文字列を貼り付け

# リバースプロキシ配下で動作させる場合は必須
TRUST_PROXY=true

# ホスト側の実行ユーザーに合わせる場合（任意）
PUID=1000
PGID=1000

```

### `docker-compose.yml` の作成

Pocket ID（v1系以降）は非rootユーザーで動作し、デフォルトでポート **`1411`** をリッスンします。

```yaml
services:
  pocket-id:
    image: ghcr.io/pocket-id/pocket-id:v1
    container_name: pocket-id
    restart: unless-stopped
    env_file:
      - .env
    ports:
      - "1411:1411"
    volumes:
      - ./data:/app/data
    healthcheck:
      test: ["CMD", "/app/pocket-id", "healthcheck"]
      interval: 1m30s
      timeout: 5s
      retries: 2
      start_period: 10s

```

コンテナを起動します。

```bash
docker compose up -d

```

起動後、リバースプロキシ側で `auth.example.com` へのHTTPSアクセスを `http://<サーバーIP>:1411` へ転送するよう設定してください。

---

## 4. 初期セットアップと最初のパスキー登録

コンテナとリバースプロキシの準備が整ったら、ブラウザから以下のURLにアクセスします。

```text
https://auth.example.com/setup

```

> **注意**：`/setup` は初期管理者アカウントを作成するためのワンタイムエンドポイントです。一度管理者登録が完了すると自動的に無効化されます。

画面の指示に従って管理者ユーザー名・メールアドレスを入力し、**「Add Passkey」** をクリックします。使用しているPC（Touch ID / Windows Hello）やスマートフォン（QRコード読み取り）、あるいはハードウェアセキュリティキー（YubiKey等）を使ってパスキーを登録すれば、管理画面へのログインが完了します。

---

## 5. アプリケーションとのOIDC連携例

Pocket IDの管理画面から **「OIDC Clients」→「Add OIDC Client」** を選択すると、各アプリと連携するための認証情報を発行できます。

### 連携の基本ステップ

1. Pocket ID側でクライアント名（例：`Forgejo`）と、アプリ側が指定する **Callback URL（リダイレクトURI）** を登録する。
2. 発行された **Client ID** と **Client Secret** を控える。
3. 連携先アプリの認証設定（OAuth2 / OIDC）に、Pocket IDのディスカバリURLを入力する。

```text
OIDC Discovery URL: https://auth.example.com/.well-known/openid-configuration

```

### 代表的なセルフホストアプリでの設定値

* **Forgejo（Gitサーバー）**
* **Authentication Source**: `OAuth2`
* **Provider**: `OpenID Connect`
* **Auto Discovery URL**: `[https://auth.example.com/.well-known/openid-configuration](https://auth.example.com/.well-known/openid-configuration)`
* **Callback URL（Pocket ID側に登録）**: `[https://git.example.com/user/oauth2/PocketID/callback](https://git.example.com/user/oauth2/PocketID/callback)`


* **Immich（フォト管理サーバー）**
* **Administration → Settings → OAuth Authentication** を有効化
* **Issuer URL**: `[https://auth.example.com](https://auth.example.com)`
* **Callback URL（Pocket ID側に登録）**: `[https://photos.example.com/auth/login](https://photos.example.com/auth/login)` およびモバイルアプリ用の `app.immich:///oauth-callback`



標準的なOIDC仕様に準拠しているため、`.well-known/openid-configuration` を読み込めるアプリケーションであれば、ほぼすべてのサービスで数分でSSO化が完了します。

---

## 6. 運用する上で気をつけたいポイント（ハマりどころ）

実際に自宅サーバーで運用してみて感じた、事前に押さえておくべき注意点は以下の3点です。

### 1. リバースプロキシのヘッダ転送漏れに注意

リバースプロキシ経由でアクセスした際、`TRUST_PROXY=true` が設定されていない、あるいはプロキシ側で `X-Forwarded-Proto: https` や `Host` ヘッダが正しく渡されていないと、Pocket ID側でオリジン不一致（RP ID mismatch）が発生し、パスキーの登録や認証に失敗します。

### 2. パスキーは必ず複数のデバイスに登録しておく

Pocket IDには「パスワードを忘れた場合のリセットメール」という概念がありません。もしパスキーを登録した端末を1台しか持っておらず、その端末が故障・紛失すると管理者であってもログイン不能（ロックアウト）になります。

* メインPC（ブラウザ / OS標準パスキー）
* スマートフォン（iCloudキーチェーン / Googleパスワードマネージャー）
* 予備のハードウェアセキュリティキー

のように、最低でも2〜3系統の異なるデバイスにパスキーを登録しておくことを強く推奨します。万が一ロックアウトした場合は、サーバーのCLIからワンタイムログインリンクを発行する救済コマンド（`docker exec pocket-id /app/pocket-id one-time-access-token <ユーザー名>`）で復旧可能です。

### 3. `/app/data` ディレクトリの定期バックアップ

SQLiteのデータベースファイル（`pocket-id.db`）やユーザーが設定したアイコン画像はすべてマウントした `./data` ディレクトリに保存されます。アプリケーション設定やOIDCクライアント情報もここに入るため、定期的なバックアップ対象に含めておきましょう。

---

## 7. おわりに

Pocket IDを導入したことで、自宅サーバー上の各種Webサービスへのログインが「パスワード入力＋TOTPコードの転記」から「指紋認証や顔認証のワンタップ」に置き換わり、日々の運用体験が劇的に快適になりました。

リソース消費も極めて小さいため、「自宅サーバーに認証基盤を入れたいけれど、AuthentikやKeycloakは重すぎる」と感じている方には最適な選択肢になります。