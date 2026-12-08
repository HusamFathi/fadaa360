import { Progress } from '@/components/ui/progress'

type Item = { key: string; label: string; n: number }

// Rows of label, count and a thin bar, for "users by city" and similar
export function BreakdownList({ items, empty }: { items: Item[]; empty: string }) {
  const total = items.reduce((sum, i) => sum + i.n, 0)
  if (total === 0) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.key} className="space-y-1">
          <div className="flex justify-between gap-2 text-sm">
            <span className="truncate">{item.label}</span>
            <span className="tabular-nums text-muted-foreground">{item.n}</span>
          </div>
          <Progress value={(item.n / total) * 100} className="h-1.5" />
        </li>
      ))}
    </ul>
  )
}
