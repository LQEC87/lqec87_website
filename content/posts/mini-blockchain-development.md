---
title: "ミニブロックチェーンを基盤から作ってローカルで使える仮想通貨とデータプラットフォームを楽しむ"
description: "Python・SQLite・Dockerを用いて、ECDSA署名・Proof of Work・P2P同期を備えたミニブロックチェーンをフルスクラッチで構築し、ローカルネットワーク上で仮想通貨と改ざん耐性データ基盤を動かした記録。"
date: "2026-11-23"
tags: ["Blockchain", "Python", "SQLite", "Docker", "Cryptography", "P2P"]
draft: false
---

# ミニブロックチェーンを基盤から作ってローカルで使える仮想通貨とデータプラットフォームを楽しむ

既存のパブリックブロックチェーンやテストネットを使えば、スマートコントラクトやトークンの発行自体はすぐに試せます。しかし、フレームワークの抽象化が厚いため、「トランザクションの署名検証からマイニング、P2Pでの分岐解決までが裏側でどう噛み合っているのか」を肌感覚で理解するのは意外と難しいものです。

そこで今回は、外部のブロックチェーン基盤に一切頼らず、**Python・SQLite・Docker だけを使ってマルチノード構成のミニブロックチェーンをゼロから実装**しました。単なる教科書の写経にとどまらず、ローカルネットワーク上で実際に送金できる「独自仮想通貨」と、任意のJSONやハッシュ値を改ざん不能な形で刻印できる「データプラットフォーム」の2役をこなす設計にしています。


## 1. システムの設計方針と全体像

個人開発やローカル環境で気軽に立ち上げて遊べるよう、構成はシンプルかつ実戦的な技術スタックを選びました。

| コンポーネント | 採用技術 | 選定理由 |
| --- | --- | --- |
| **言語・APIサーバー** | Python + FastAPI | 非同期HTTP通信によるP2PゴシッププロトコルとクライアントAPIを簡潔に記述できるため |
| **暗号・署名方式** | ECDSA（secp256k1） + SHA-256 | ビットコイン等と同じ楕円曲線暗号を使い、公開鍵からウォレットアドレスを導出するため |
| **ストレージ** | SQLite（WALモード） | 各ノードが外部DBサーバーなしで独立してブロック・Mempool・状態テーブルを永続化できるため |
| **実行環境・ネットワーク** | Docker Compose / LAN・VPN | 複数ノードをコンテナとして起動し、ローカルLANやオーバーレイVPN越しにP2P同期するため |

各ノードは対等（Peer-to-Peer）な立場を持ち、以下の流れで自律的に同期します。

```text
[クライアント / CLI / Web UI]
       │  1. 署名済みトランザクション送信 (送金 or データ記録)
       ▼
┌──────────────────────────────────────────────────────────┐
│ Node A (FastAPI + Miner + SQLite)                        │
│  ├─ Mempool (未承認トランザクション一時保管)               │
│  ├─ PoW Miner (ナンス探索・ブロック生成)                  │
│  └─ Chain / State DB (確定残高・データストア管理)         │
└──────────────┬───────────────────────────┬───────────────┘
               │ 2. P2P ブロードキャスト      │ 2. P2P ブロードキャスト
               ▼                           ▼
┌────────────────────────────┐ ┌────────────────────────────┐
│ Node B (Docker Container)  │ │ Node C (Remote / LAN PC)   │
│  └─ 署名・難易度検証 & 同期 │ │  └─ 署名・難易度検証 & 同期 │
└────────────────────────────┘ └────────────────────────────┘

```

---

## 2. 仮想通貨とデータプラットフォームを両立するデータ構造

今回の設計の肝は、トランザクションに `tx_type`（トランザクション種別）を持たせることで、**通貨の移転**と**任意データの永続化**を同じコンセンサス基盤の上で扱えるようにした点です。

### トランザクションの構造

* **`transfer`（仮想通貨の送金）**：送信元アドレスから受信先アドレスへ指定額を移動する。マイニング報酬（Coinbaseトランザクション）もこの拡張として扱う。
* **`data`（データプラットフォーム記録）**：`namespace`（用途識別子）と任意の `payload`（JSONオブジェクトやファイルのSHA-256ハッシュ値など）をブロックに刻み込む。

すべてのトランザクションにはリプレイ攻撃を防ぐための `nonce`（送信元ごとの連番）と、送信者の秘密鍵で生成した `signature` を付与します。

### ブロックヘッダの構造

```json
{
  "index": 42,
  "timestamp": 1797170400.125,
  "previous_hash": "00000a8f9c3d1e4b7a2f...",
  "merkle_root": "8f4b2e19c7a03d551e9b...",
  "difficulty": 5,
  "nonce": 1849203,
  "transactions": [ ... ],
  "hash": "0000041c8e9b2d7a0f6c..."
}

```

---

## 3. コア機能の実装ポイント（Python）

基盤として外せない3つの重要ロジックの実装を抜粋します。

### 1. Canonical JSON によるハッシュ計算とECDSA署名検証

ブロックチェーンでは、ノード間で1バイトでもシリアライズ結果が異なるとハッシュ値が一致せず合意形成が破綻します。Pythonの辞書をJSON化する際は、必ずキーをソートし空白を除去した正規化JSON（Canonical JSON）を生成してからハッシュ化します。

```python
import hashlib
import json
from typing import Any
from ecdsa import VerifyingKey, SECP256k1, BadSignatureError

def canonical_hash(data: dict[str, Any]) -> str:
    """キー順序と区切り文字を固定してSHA-256ハッシュを計算する"""
    encoded = json.dumps(data, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()

def pubkey_to_address(pubkey_hex: str) -> str:
    """公開鍵（16進文字列）からウォレットアドレスを導出する"""
    digest = hashlib.sha256(bytes.fromhex(pubkey_hex)).hexdigest()
    return f"lc1{digest[:38]}"

def verify_transaction(tx: dict[str, Any]) -> bool:
    """トランザクションの署名と送信元アドレスの整合性を検証する"""
    if tx.get("sender") == "COINBASE":
        return True

    pubkey_hex = tx.get("public_key", "")
    signature_hex = tx.get("signature", "")
    if pubkey_to_address(pubkey_hex) != tx.get("sender"):
        return False

    # 署名対象から signature フィールド自体は除外する
    unsigned_payload = {k: v for k, v in tx.items() if k != "signature"}
    msg_hash = bytes.fromhex(canonical_hash(unsigned_payload))

    try:
        vk = VerifyingKey.from_string(bytes.fromhex(pubkey_hex), curve=SECP256k1)
        return vk.verify_digest(bytes.fromhex(signature_hex), msg_hash)
    except (BadSignatureError, ValueError):
        return False

```

### 2. Proof of Work（PoW）と動的難易度調整

ローカル環境で遊んでいると、マイニングノードを増減させた途端にブロック生成間隔が極端に速くなったり遅くなったりします。そこで、直近 $N$ ブロック（例：10ブロック）の平均生成時間を計測し、目標時間（例：10秒）に近づくよう `difficulty`（先頭に要求する `0` の桁数）を自動調整します。

```python
import time

TARGET_BLOCK_TIME = 10.0  # 目標ブロック生成間隔（秒）
ADJUST_INTERVAL = 10      # 難易度を再計算するブロック間隔

def calculate_next_difficulty(chain: list[dict[str, Any]]) -> int:
    latest = chain[-1]
    current_diff = latest["difficulty"]

    if latest["index"] == 0 or latest["index"] % ADJUST_INTERVAL != 0:
        return current_diff

    window_start = chain[-ADJUST_INTERVAL]
    elapsed = latest["timestamp"] - window_start["timestamp"]
    expected = TARGET_BLOCK_TIME * ADJUST_INTERVAL

    if elapsed < expected * 0.5:
        return current_diff + 1
    elif elapsed > expected * 1.5 and current_diff > 1:
        return current_diff - 1
    return current_diff

```

### 3. 最長チェーン則（Longest Chain Rule）による分岐解決

複数のノードがほぼ同時に有効なブロックを採掘すると、一時的にチェーンが分岐（フォーク）します。各ノードはピアから新しいブロック通知を受け取った際、自身のチェーンより長く、かつ全ブロックのハッシュ・PoW難易度・トランザクション署名が正当なチェーンが存在すれば、**自身のチェーンを巻き戻して最長チェーンへ切り替えます**。この際、取り残されたブロック内のトランザクションは再びMempoolへ戻すことで消失を防ぎます。

---

## 4. ローカル環境での具体的な楽しみ方

システムが組み上がると、ローカルネットワーク上で様々な実験ができるようになります。

### 楽しみ方①：ローカル仮想通貨でマイニング競争と送金体験

Docker Compose でマイニング速度（ハッシュレート上限）を変えた3〜4台のノードを立ち上げると、計算力の高いノードが多くのマイニング報酬を獲得していく様子がリアルタイムで観察できます。
家庭内や友人同士でそれぞれローカルウォレットを作成すれば、ブロック生成待ち（Confirmation）や手数料設定を含めた「本物と同じ仕組みの仮想通貨のやり取り」を手元で体験できます。

### 楽しみ方②：改ざん耐性のある分散データプラットフォームとして使う

`data` トランザクションを活用すると、中央管理者のいないデータ記録基盤として機能します。

```json
{
  "tx_type": "data",
  "sender": "lc19a8f3c2e1b04d7721a9e5c8b4f102d3e4a5b",
  "nonce": 12,
  "timestamp": 1797171200.0,
  "namespace": "sensor.env.room01",
  "payload": {
    "temperature_c": 22.4,
    "humidity_pct": 48.2,
    "co2_ppm": 640,
    "raw_log_sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  },
  "signature": "3045022100..."
}

```

* 自宅内の環境センサー（温度・湿度・CO2など）の定期スナップショットや生ログのハッシュ値を記録する
* 自分のデジタル署名付きで、プログラムのビルド成果物やドキュメントのタイムスタンプ（存在証明）を刻む

RDBMSの単一テーブルと違い、各ノードが暗号学的に連鎖した履歴を保持しているため、後から過去レコードだけを書き換えることが原理的に不可能になります。

---

## 5. 実装してハマったポイントと解決策

実際に複数ノードを同時稼働させてみると、机上の設計では見えなかったバグが次々と顔を出しました。

1. **Mempool内の二重支払い（Double Spend）抜け道**
* **現象**：確定済み残高が `100` ある状態で、1ブロックが確定するまでの数秒間に `80` の送金トランザクションを2連続で投げると、両方ともMempoolを通過してしまった。
* **対策**：残高チェック時に「確定済みチェーン上の残高」だけでなく、**「すでにMempoolに入っている同一送信者の未承認支出額」を差し引いた利用可能残高**で検証するよう修正しました。


2. **SQLiteのロック競合（`database is locked`）**
* **現象**：バックグラウンドのマイニングスレッドが新ブロックを書き込む瞬間と、外部からのAPIリクエストが重なるとSQLiteがロックエラーを吐くことがあった。
* **対策**：SQLite接続時に `PRAGMA journal_mode=WAL;`（Write-Ahead Logging）を有効化し、書き込み処理をスレッドセーフなキュー／ロック経由に統一することで解消しました。


3. **チェーン再編成（Reorg）時の状態不整合**
* **現象**：長いチェーンに切り替えた際、残高テーブルの更新差分だけを巻き戻そうとして計算ズレが発生した。
* **対策**：ローカル規模のブロック数であれば、ジェネシスブロックから最新ブロックまで状態（残高・データインデックス）を再構築（リプレイ）しても数ミリ秒で終わるため、Reorg時はスナップショットから決定論的に再計算する方式に割り切り、バグを根絶しました。



---

## 6. おわりに

ブロックチェーンを基盤から自作してみると、一見複雑に見える分散合意や暗号技術が、「ハッシュ連鎖」「公開鍵署名」「最長チェーン選択」という非常に明快なルールの組み合わせで成り立っていることが実感できます。

ローカル環境で完結するミニブロックチェーンは、実験に失敗しても誰にも迷惑がかからず、難易度やブロック報酬、データ構造を好きなように改造できる最高のサンドボックスです。次はブロック内のトランザクション検証を軽量化する **Merkle Proof（SPV検証）** や、ブロックとトランザクションを可視化する **ローカル向けブロックエクスプローラーUI** を組み込んでさらに遊んでみる予定です。