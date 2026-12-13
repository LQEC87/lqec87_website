---
title: "DEMを用いた洪水シミュレーションをC++20へ移植した話"
date: "2026-12-10"
summary: "計算ボトルネックの解消と流向アルゴリズムの検証プロセスについてまとめます。"
tags: ["C++20", "Simulation", "GIS"]
---

# DEMを用いた洪水シミュレーションをPythonからC++20へ移植した話

DEM（Digital Elevation Model：数値標高モデル）を使った2次元洪水氾濫シミュレーションを、プロトタイプ段階のPython（NumPy）実装からC++20へフルスクラッチで移植しました。結果として、大規模グリッドでの計算時間を約45分から約12秒（200倍以上高速化）まで短縮できたため、モデルの設計方針、C++20機能の活用ポイント、移植時に踏んだ罠をまとめます。

---

## 1. 背景：なぜPythonからC++20へ移植したのか

流域の浸水深や氾濫範囲を予測する2次元浅水モデルでは、対象エリアを格子状（グリッド）に分割し、各セルの水位とセル間の流量（フラックス）を微小時間ステップごとに更新します。

初期検証では開発スピードを重視してPython + NumPyで実装しました。小規模なテスト地形（200 × 200 セル）であれば数秒で完了していましたが、実務レベルの高解像度DEM（5mメッシュ・2000 × 2000 セル＝400万グリッド）を適用した途端、実用限界を迎えました。

**Python実装で直面したボトルネック**

* **時間発展ループの直列性**：CFL条件（クーラン条件）を満たすため、時間刻み幅 $\Delta t$ は0.05秒〜0.2秒程度になり、数時間の現象を追うだけで数万〜数十万ステップの反復が必要になる。
* **中間配列のアロケーション**：NumPyの配列スライス演算（`h[1:, :] - h[:-1, :]` など）を1ステップ中に何度も行うと、一時配列の確保と解放が頻発し、メモリ帯域がボトルネックになる。
* **乾湿（Wet/Dry）判定の分岐**：水深がほぼゼロのセル（ドライセル）をスキップする処理や、逆流防止のリミッター処理をベクトル化すると、マスク配列の生成コストが計算本体を上回る。

実行速度とメモリ効率を極限まで引き出すため、言語仕様がモダン化され安全性とゼロオーバーヘッド抽象化を両立できる **C++20** への移植を決断しました。

---

## 2. シミュレーションモデルの概要

今回実装したのは、Batesら（2010）によって提案された局所慣性方程式（Local Inertial Equations）をベースにした2次元氾濫モデルです。完全な浅水方程式から移流項を省略することで計算コストを抑えつつ、常流・射流の遷移や背水効果を実用的な精度で再現できます。

各時間ステップでは、以下の2段階を交互に計算します。

1. **フラックス（単位幅流量）の更新**：隣接セル間の水面勾配とマニングの粗度係数 $n$ から、次の時刻の流量 $q^{t+\Delta t}$ を算出する。
2. **水深の更新（連続の式）**：各セルに流入・流出する4方向のフラックスの収支と降雨量から、水深 $h^{t+\Delta t}$ を更新する。

時間刻み幅 $\Delta t$ は、数値振動を防ぐために以下のCFL条件から動的に決定します。

$$\Delta t = \alpha \frac{\Delta x}{\sqrt{g \cdot h_{\max}}}$$

ここで $\Delta x$ はDEMのグリッド解像度、$g$ は重力加速度、$h_{\max}$ は領域内の最大水深、$\alpha$ は安全係数（0.3〜0.7程度）です。

---

## 3. C++20への移植設計とモダン機能の活用

単なる「C with Classes」ではなく、バグを防ぎつつコンパイラの最適化を引き出すために以下の設計を採用しました。

### 1次元フラット配列と `std::span` によるビュー設計

2次元グリッド $(ny, nx)$ を `std::vector` のネストで表現すると、行ごとにメモリが不連続になりキャッシュミスが多発します。すべての状態変数（標高 `z`、水深 `h`、x方向流量 `qx`、y方向流量 `qy`）は**1次元の `std::vector` として連続領域に確保**しました。

さらに、関数へ配列を渡す際は生ポインタや `std::vector` の参照ではなく、C++20で導入された **`std::span`** を使用しています。これにより、境界チェックの意図を明確にしつつゼロオーバーヘッドでデータを扱えます。

### `constexpr` と `std::numbers` による物理定数管理

物理定数や数値安定化のための微小閾値（ドライセル判定の `h_min` など）はすべて `constexpr` でコンパイル時定数化し、マジックナンバーを排除しました。

### `std::format` による軽量・高速な出力

シミュレーション途中経過のログ出力や、GISソフト（QGISなど）で読み込むための Esri ASCII Grid（`.asc`）ファイルの書き出しには **`std::format`** を採用しました。従来の `iostream` のフォーマット指定よりも記述が直感的で、出力処理のオーバーヘッドも抑えられます。

---

## 4. コア処理の実装比較（Python vs C++20）

x方向のフラックス更新および水深更新のコアロジックを比較します。

### 移植前：Python（NumPy）実装

```python
import numpy as np

def step_python(z: np.ndarray, h: np.ndarray, qx: np.ndarray, qy: np.ndarray,
                dx: float, dt: float, n_manning: float, g: float = 9.80665) -> None:
    h_min = 1e-4
    # 水位 eta = z + h
    eta = z + h
    
    # x方向フラックス更新（内部セル）
    h_flow = np.maximum(eta[:, :-1], eta[:, 1:]) - np.maximum(z[:, :-1], z[:, 1:])
    wet_mask = h_flow > h_min
    
    slope = (eta[:, :-1] - eta[:, 1:]) / dx
    denom = 1.0 + g * dt * (n_manning ** 2) * np.abs(qx[:, 1:-1]) / np.maximum(h_flow ** (7.0 / 3.0), 1e-10)
    
    qx_new = np.where(wet_mask, (qx[:, 1:-1] + g * dt * h_flow * slope) / denom, 0.0)
    qx[:, 1:-1] = qx_new

    # y方向フラックス更新（省略）...

    # 連続の式による水深更新
    dh = dt / dx * ((qx[:, :-1] - qx[:, 1:]) + (qy[:-1, :] - qy[1:, :]))
    h[:, :] = np.maximum(0.0, h + dh)

```

短いコードですが、1ステップごとに `eta`、`h_flow`、`wet_mask`、`slope`、`denom`、`qx_new` と多数の一時配列が生成されます。

### 移植後：C++20 + OpenMP 実装

```cpp
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <numbers>
#include <span>
#include <vector>

struct SimParams {
    std::size_t nx;
    std::size_t ny;
    double dx;
    double n_manning;
    static constexpr double g = 9.80665;
    static constexpr double h_min = 1e-4;
};

class FloodSolver {
public:
    explicit FloodSolver(const SimParams& params)
        : params_(params),
          z_(params.nx * params.ny, 0.0),
          h_(params.nx * params.ny, 0.0),
          qx_((params.nx + 1) * params.ny, 0.0),
          qy_(params.nx * (params.ny + 1), 0.0) {}

    void step(double dt) {
        const std::size_t nx = params_.nx;
        const std::size_t ny = params_.ny;
        const double dx = params_.dx;
        const double gn2 = SimParams::g * params_.n_manning * params_.n_manning;

        // 1. x方向フラックス更新（一時配列ゼロ・スレッド並列）
        #pragma omp parallel for collapse(2) schedule(static)
        for (std::size_t y = 0; y < ny; ++y) {
            for (std::size_t x = 1; x < nx; ++x) {
                const std::size_t idx_L = y * nx + (x - 1);
                const std::size_t idx_R = y * nx + x;
                const std::size_t q_idx = y * (nx + 1) + x;

                const double z_L = z_[idx_L];
                const double z_R = z_[idx_R];
                const double eta_L = z_L + h_[idx_L];
                const double eta_R = z_R + h_[idx_R];

                const double h_flow = std::max(eta_L, eta_R) - std::max(z_L, z_R);
                if (h_flow <= SimParams::h_min) {
                    qx_[q_idx] = 0.0;
                    continue;
                }

                const double slope = (eta_L - eta_R) / dx;
                const double q_old = qx_[q_idx];
                // std::pow(h_flow, 7.0/3.0) より高速な cbrt 活用
                const double h_cbrt = std::cbrt(h_flow);
                const double h_7_3 = h_flow * h_flow * h_cbrt;
                const double denom = 1.0 + SimParams::g * dt * (params_.n_manning * params_.n_manning) * std::abs(q_old) / h_7_3;

                qx_[q_idx] = (q_old + SimParams::g * dt * h_flow * slope) / denom;
            }
        }

        // 2. y方向フラックス更新（同様に実装）...

        // 3. 連続の式による水深更新
        const double dt_dx = dt / dx;
        #pragma omp parallel for collapse(2) schedule(static)
        for (std::size_t y = 0; y < ny; ++y) {
            for (std::size_t x = 0; x < nx; ++x) {
                const std::size_t idx = y * nx + x;
                const double qx_in  = qx_[y * (nx + 1) + x];
                const double qx_out = qx_[y * (nx + 1) + (x + 1)];
                const double qy_in  = qy_[y * nx + x];
                const double qy_out = qy_[(y + 1) * nx + x];

                const double h_next = h_[idx] + dt_dx * ((qx_in - qx_out) + (qy_in - qy_out));
                h_[idx] = std::max(0.0, h_next);
            }
        }
    }

    [[nodiscard]] std::span<const double> water_depth() const noexcept {
        return h_;
    }

private:
    SimParams params_;
    std::vector<double> z_;
    std::vector<double> h_;
    std::vector<double> qx_;
    std::vector<double> qy_;
};

```

ここでの重要な最適化ポイントは、摩擦項の分母にある $h_{\text{flow}}^{7/3}$ の計算です。汎用的な `std::pow(h_flow, 7.0 / 3.0)` は対数と指数関数の呼び出しを伴い非常に低速ですが、**`std::cbrt(h_flow)`（立方根）を使って `h_flow * h_flow * std::cbrt(h_flow)` と展開**するだけで、同じ精度を保ちつつループ全体の速度が劇的に向上しました。

---

## 5. ベンチマーク結果

同じ実地形DEMデータ（2000 × 2000 セル＝400万グリッド、物理時間 3時間分・約54,000ステップ）を用いて実行時間を計測しました。

* **実行環境**：AMD Ryzen 9 7950X（16コア / 32スレッド）、DDR5 64GB、Ubuntu 24.04、GCC 14.2
* **コンパイルオプション**：`-O3 -march=native -std=c++20 -fopenmp`

| 実装パターン | 実行時間 | Python比の高速化倍率 | 備考 |
| --- | --- | --- | --- |
| Python 3.12 + NumPy | 2,710秒（約45分） | 1.0x | 一時配列のメモリ帯域が律速 |
| C++20（シングルスレッド） | 138秒（約2.3分） | 19.6x | キャッシュ局所性と `cbrt` 展開の効果 |
| **C++20 + OpenMP（16スレッド）** | **11.8秒** | **229.7x** | 格子更新の完全並列化 |

シングルスレッドの時点でも約20倍高速化し、OpenMPによる並列化を加えることで**約230倍の高速化**を達成しました。45分かかっていた試行錯誤が12秒で終わるようになったため、粗度係数のパラメータチューニングや異なる降雨シナリオの比較がリアルタイム感覚で行えるようになりました。

---

## 6. 移植時にハマったポイントと対策

### 1. 浮動小数点誤差によるドライセル境界の不一致

PythonとC++で同一の初期条件を与えたにもかかわらず、1万ステップあたりから浸水先端の位置が1セル分ずれる現象が起きました。原因は、演算順序の違いによる $10^{-16}$ レベルの丸め誤差が、閾値 `h_min` 付近の分岐（`if (h_flow <= h_min)`）を跨いだことでした。

* **対策**：検証フェーズでは両言語で完全に同一の演算順序（括弧の位置や `std::cbrt` の使用）に揃え、100ステップごとに最大絶対誤差（$L_\infty$ ノルム）が $10^{-13}$ 未満であることを自動テストで保証してから最適化を進めました。

### 2. `-ffast-math` の安易な有効化による水収支の破綻

さらなる高速化を狙って `-ffast-math` を付与したところ、ごく浅い水深の斜面で `NaN` が発生してシミュレーションが発散しました。`NaN` や無限大のチェックが省略され、ゼロ除算ガードが意図通り機能しなくなったためです。

* **対策**：物理シミュレーションでは質量保存則（水収支の整合性）が最優先のため、`-ffast-math` は使わず、安全性の高い `-O3 -march=native` に留めました。

### 3. メモリレイアウトとフォルスシェアリング

当初は出力ファイル作成の都合で構造体の配列（AoS：`std::vector<Cell>`）にしていましたが、フラックス更新時に不要なデータまでキャッシュラインに載ってしまい速度が伸び悩みました。物理量ごとに配列を分ける **SoA（Structure of Arrays）** に変更したことで、SIMDベクトル化とプリフェッチが効き、約1.8倍の追加高速化が得られました。

---

## 7. おわりに

「アルゴリズムの検証や前処理・可視化はPythonで行い、計算コアだけをC++20へ切り出す」というアプローチは、数値シミュレーション開発において非常に強力な選択肢です。特にC++20では `std::span` や `std::format` によってコードの見通しが格段に良くなり、かつてのようなポインタ操作の煩雑さを感じずに実装できました。

今後は、このC++20ソルバーを `nanobind` でPythonモジュール化し、Jupyter Notebook上から直接C++の計算エンジンを叩いてGeoPandasやMatplotlibとシームレスに連携させる予定です。