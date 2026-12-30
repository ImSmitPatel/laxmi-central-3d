export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="bg-emerald-900 text-ivory"><div className="wrap grid gap-6 py-14 md:grid-cols-[1.1fr_1fr] md:items-end md:py-20"><h1 className="text-5xl md:text-7xl">{title}</h1>{children && <div className="max-w-[56ch] text-lg text-emerald-200">{children}</div>}</div></div>;
}
