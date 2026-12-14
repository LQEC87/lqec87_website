"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function ThankYou() {
    const router = useRouter();
    const [seconds, setSeconds] = useState(5);

    useEffect(() => {
        // 1秒ごとのカウントダウン表示用
        const interval = setInterval(() => {
            setSeconds((prev) => (prev > 1 ? prev - 1 : 0));
        }, 1000);

        // 5秒後にリダイレクト
        const timer = setTimeout(() => {
            router.replace("/");
        }, 5000);

        return () => {
            clearInterval(interval);
            clearTimeout(timer);
        };
    }, [router]);
    
    return (
        <>
            <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
                <h1 className="text-6xl text-center">Thank you for your inquiry.</h1>
                <div className="h-12"></div>
                {/* <div className="mx-20">
                    管理者に送信されました。返信に時間が掛かる場合があります。ご容赦ください。<br />
                </div> */}
                <div>
                    ここは設計中です。実装までしばらくお待ちください。
                    メールはこちら：<a href="mailto:contact@lqec87.dev">contact@lqec87.dev</a>
                </div>
                <div>
                    {seconds} 秒後に戻ります...
                </div>
            </section>
        </>
    )
}