const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200',
  conference: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  sports: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  theatre: 'bg-amber-50 text-amber-800 ring-amber-200',
};

export function CategoryBadge({ category }: { category: string }) {
  const key = category.trim().toLowerCase();
  const style = CATEGORY_STYLES[key] ?? 'bg-slate-100 text-slate-700 ring-slate-200';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${style}`}
    >
      {category}
    </span>
  );
}
