"use client";

import { FormEvent, useEffect, useState } from "react";
import { Card } from "./components/Card";
import { useRouter } from "next/navigation";

const MESSAGES = [
  '“作っては測り、測っては磨く”',
  '“手作業を疑い、仕組みで解く”',
  '“依存を減らし、自律を設計する”',
  '“知行合一”',
]

export default function Home() {
    const router = useRouter();
    const [text, setText] = useState<string>('');

    const pickRandom = () => {
        const index = Math.floor(Math.random() * MESSAGES.length);
        setText(MESSAGES[index]);
    };

    useEffect(() => {
        pickRandom();
    }, []);

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault(); // ページ遷移・リロードを止める

        // name属性をつけたinput/textareaから値をまとめて取得
        const formData = new FormData(e.currentTarget);
        const data = {
            name: formData.get("name"),
            content: formData.get("content"),
            email: formData.get("email"),
        };

        console.log("送信データ:", data);

        // ここで fetch("/api/contact", { method: "POST", body: JSON.stringify(data) }) などを実行
    
        router.push("/thanks")
    };

    return (
        <div className="">
            {/* 画面横幅いっぱいに広がるヒーローセクション */}
            <section className="w-full bg-linear-to-b from-cyan-950/40 to-slate-950 py-24 px-4">
                <div className="mx-auto max-w-5xl text-center">
                    <h1 className="text-4xl font-bold sm:text-6xl">LQEC87</h1>
                    <p className="mt-8 text-slate-400">
                        {text}
                    </p>
                </div>
            </section>

            {/* 本文 */}
            <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
                <h2 className="text-2xl font-bold" id="about">About</h2>
                <hr />
                <div className="my-12 text-4xl text-center font-mincho">
                    原理原則から理解し、一気通貫で「仕組み」をつくる。
                </div>
                <div className="px-5 text-sm text-center">
                    情報工学を専攻するエンジニアとして、数値シミュレーションの高速化研究から、<br />
                    ゼロから設計するセルフホストインフラ、日々の課題を解決するWeb・IoT開発まで、<br />
                    領域を横断したものづくりに取り組んでいます。
                </div>
                <div className="h-10"></div>
                <div className="relative rounded-2xl border border-neutral-300 p-16 bg-slate-900">
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-slate-700 px-2 text-sm font-bold">
                        Script
                    </span>
                    <p className="font-mono">
                        理論と実装の境界をなくし、「まずは動く仕組みを作り、実測データをもとに徹底的に磨き上げる」ことを信条とするエンジニアです。低レイヤーの高速化からインフラ基盤の構築、Webアプリケーション開発、さらにはハードウェアを用いた環境センシングまで、領域を限定せず「自分の手で仕組み全体を設計し、制御できる状態をつくること」に強いこだわりを持っています。
                        <br /><br />
                        大学では情報工学を専攻し、現在は卒業研究としてデジタル標高モデル（DEM）を用いた2次元洪水シミュレーションの高速化および高精度化に取り組んでいます。既存のPython実装をベースに、計算ボトルネックの解消と物理モデルの精緻化を目指し、C++20への全面的な移植とアルゴリズムの刷新を進めています。複数の流向アルゴリズムの比較検証や独自バイナリ形式によるデータ処理の最適化、さらにはGISツールや統計指標を用いた客観的な精度評価を通じて、「数理モデルをいかに現実の計算機上で高速かつ正確に動かすか」という課題と日々向き合っています。こうした計算効率への探究心は、競技プログラミングや数論アルゴリズムの最適化に取り組む中でも培われてきた私の技術的な土台です。
                        <br /><br />
                        ソフトウェア開発と同じくらい情熱を注いでいるのが、自律したインフラストラクチャとネットワークの構築です。ブラックボックス化された環境に頼りきることを避け、仮想化基盤やコンテナ技術を駆使したセルフホスト環境をゼロから設計・運用しています。限られたネットワーク環境下でも安全かつ快適にサービスを公開できるよう、オーバーレイネットワークやリバースプロキシ、エッジコンピューティングを組み合わせた多層的な構成を実践しています。また、認証基盤の設計においてはパスワードレスなパスキー認証を徹底するなど、利便性と堅牢性を両立させたシステム運用を重視しています。
                        <br /><br />
                        「身の回りの課題をテクノロジーで可視化し、仕組みで解決する」という姿勢は、個人開発や研究室でのシステム構築にも表れています。マイコンや環境センサーを用いたデータロガーの自作から始まり、蓄積された数十万件規模の計測データをより高速かつ柔軟に扱えるよう、バックエンド基盤のモダン化やデータベース設計の刷新を行ってきました。さらに近年は、ローカル環境での大規模言語モデル（LLM）の量子化や推論最適化にも取り組み、自前の推論サーバーとWebフロントエンドを連携させた翻訳アプリケーションの開発など、AI技術を実用的なシステムへと落とし込む実践を重ねています。
                        <br /><br />
                        私の強みは、ハードウェアに近いレイヤーからインフラ、バックエンド、そしてユーザーが直接触れるUIまでを地続きのものとして捉え、一気通貫で形にできる総合力です。未知の技術や複雑な問題に直面したときこそ、表面的な対処にとどまらず原理原則から理解し、再現性のある「仕組み」として解決策を実装する。これからも技術の進化を貪欲に吸収しながら、確かな裏付けと実用性を兼ね備えたシステムを生み出し続けます。
                    </p>
                </div>
            </section>

            {/* 通常のコンテンツセクション（必要な箇所だけ max-w-5xl で中央寄せ） */}
            <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
                <h2 className="text-2xl font-bold" id="projects">Projects</h2>
                <hr />
                <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    <Card
                        tag="Python"
                        title="useful_functions"
                        description="標準ライブラリの枠を超えた高精度な数学演算、低レイヤのアルゴリズム、および日常的なシステム制御を単一のパッケージに統合した、開発者向けの強力なユーティリティモジュールです。"
                        footer={
                            <a
                                href="https://github.com/LQEC87/useful_functions"
                                className="text-sm font-medium text-sky-400 transition hover:text-sky-300"
                            >
                                詳細を見る →
                            </a>
                        }
                    />

                    <Card
                        tag="Next.js"
                        title="ink — Markdown Editor"
                        description="KaTeX数式対応のMarkdownエディタ（Next.js製）"
                        footer={
                            <a
                                href="https://github.com/LQEC87/ink-md-editor"
                                className="text-sm font-medium text-sky-400 transition hover:text-sky-300"
                            >
                                詳細を見る →
                            </a>
                        }
                    />

                    <Card
                        tag="LLM"
                        title="地元の翻訳者"
                        description="ローカルLLMでサーバーを立て、翻訳アプリを作成しました。使ってください。"
                        footer={
                            <a
                                href="https://translate-app.lqec87.workers.dev"
                                className="text-sm font-medium text-sky-400 transition hover:text-sky-300"
                            >
                                詳細を見る →
                            </a>
                        }
                    />

                    <Card
                        tag="VBS"
                        title="Command center"
                        description="VBSを使ってWindowsにあるコマンドプロンプト(cmd.exe)のようなものを作成"
                    />

                    <Card
                        tag="Python-pi"
                        title="primesieve-python"
                        description="!FORK PROJECT! primesieve C++ ライブラリ用の Python バインディング。どんな純粋なPythonコードよりも、桁違いに高速に素数を生成します！"
                        footer={
                            <a
                                href="https://github.com/LQEC87/primesieve-python"
                                className="text-sm font-medium text-sky-400 transition hover:text-sky-300"
                            >
                                詳細を見る →
                            </a>
                        }
                    />

                    <Card
                        tag="Website"
                        title="LQEC87.github.io"
                        description="一番最初に作成した私のウェブサイト"
                        footer={
                            <a
                                href="https://lqec87.github.io/"
                                className="text-sm font-medium text-sky-400 transition hover:text-sky-300"
                            >
                                詳細を見る →
                            </a>
                        }
                    />
                </div>
            </section>

            {/* 結論 */}
            <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
                <h2 className="text-2xl font-bold" id="about">4 U</h2>
                <hr />
                <div className="my-12 text-4xl text-center font-mincho">
                    Tell me about YOU!
                </div>
                <div className="relative rounded-2xl border border-neutral-300 p-16 bg-slate-900">
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-emerald-800 px-2 text-xl font-bold">
                        お問い合わせ
                    </span>
                    <form onSubmit={handleSubmit}>
                        <div className="flex flex-col">
                            <label htmlFor="name">
                                お名前
                            </label>
                            <input type="text" name="name" id="name" autoComplete="name" placeholder="名の前 太郎" required className="h-10 bg-stone-300 text-2xl text-black" />
                            <div className="h-10"></div>
                            <label htmlFor="name">
                                メールアドレス
                            </label>
                            <input type="email" name="email" id="email" autoComplete="email" placeholder="taro@example.com" required className="h-6 bg-stone-300 text-md text-black" />
                            <div className="h-10"></div>
                            <label htmlFor="content">内容</label>
                            <textarea name="content" id="content" placeholder="お問い合わせ内容を入力してください" required className="h-50 min-h-12 max-h-200 bg-stone-300 font-mono text-black"></textarea>
                            <div className="h-10"></div>
                            <div className="w-full flex justify-center">
                                <input type="submit" value="送信" className="bg-neutral-800 px-3 py-0.5 border rounded-lg hover:opacity-75" />
                            </div>
                        </div>
                    </form>
                </div>
            </section>
        </div>
    );
}
