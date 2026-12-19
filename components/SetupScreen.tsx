export default function SetupScreen() {
  return (
    <div className="min-h-dvh grid place-items-center p-4">
      <div className="card p-6 max-w-xl w-full space-y-3">
        <h1 className="text-xl font-extrabold">لازم نربط Supabase الأول</h1>
        <p className="text-sm text-muted leading-relaxed">المنصة محتاجة قاعدة بيانات علشان الفريق يشتغل مع بعض. اعمل الخطوات دي مرة واحدة:</p>
        <ol className="list-decimal ms-5 space-y-2 text-sm leading-relaxed">
          <li>اعمل مشروع على <b>supabase.com</b> (مجاني).</li>
          <li>من <b>SQL Editor</b> الصق محتوى ملف <span className="mono">supabase/schema.sql</span> وشغّله.</li>
          <li>من <b>Authentication ← Providers ← Email</b> اقفل «Confirm email» لو عايز الدخول المباشر.</li>
          <li>من <b>Project Settings ← API</b> انسخ <span className="mono">Project URL</span> و<span className="mono">anon public key</span>.</li>
          <li>حطهم في <span className="mono">.env.local</span> (وفي Vercel Environment Variables) باسم <span className="mono">NEXT_PUBLIC_SUPABASE_URL</span> و<span className="mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</span>، وكمان <span className="mono">GEMINI_API_KEY</span> للمساعد الذكي.</li>
          <li>أعد تشغيل المشروع (أو اعمل Redeploy).</li>
        </ol>
      </div>
    </div>
  );
}
