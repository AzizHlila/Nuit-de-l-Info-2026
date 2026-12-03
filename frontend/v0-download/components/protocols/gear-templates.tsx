'use client'

import { useState } from 'react'
import { Droplets, Minus, Plus, RotateCcw, Save, ShieldAlert, Trash2, UtensilsCrossed, Wrench } from 'lucide-react'
import { formatTime } from '@/lib/star-command/format'
import type { GearCategory, GearItem } from '@/lib/star-command/protocols-types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Panel, PanelHeader } from '@/components/star-command/primitives'
import { CheckToggle } from './check-toggle'
import { useProtocols } from './protocols-provider'

const gearCategories: { id: GearCategory; label: string; icon: typeof Droplets }[] = [
  { id: 'water', label: 'Water & Hydration', icon: Droplets },
  { id: 'food', label: 'Food', icon: UtensilsCrossed },
  { id: 'safety', label: 'Communication & Safety', icon: ShieldAlert },
  { id: 'technical', label: 'Technical Tools', icon: Wrench },
]

const fieldClass =
  'h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function GearTemplates() {
  const { state, source, selectTemplate, resetGear, saveGear } = useProtocols()
  const [saving, setSaving] = useState(false)
  const active = state.templates.find((t) => t.id === state.activeTemplateId)
  const packed = state.gear.filter((i) => i.packed).length

  async function handleSave() {
    setSaving(true)
    try {
      await saveGear()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel aria-labelledby="gear-title">
      <PanelHeader id="gear-title" eyebrow="03 · Out-of-camp" title="Extravehicular Gear Templates" source={source} />

      <div className="flex flex-col gap-4 border-b border-border px-5 py-4">
        <div role="radiogroup" aria-label="Gear template" className="grid gap-2 sm:grid-cols-3">
          {state.templates.map((t) => {
            const selected = t.id === state.activeTemplateId
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => selectTemplate(t.id)}
                className={cn(
                  'flex flex-col gap-1 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  selected ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-muted-foreground/40',
                )}
              >
                <span className={cn('text-sm font-semibold uppercase tracking-[0.04em]', selected ? 'text-primary' : 'text-foreground')}>
                  {t.name}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {t.durationDays} {t.durationDays === 1 ? 'day' : 'days'} · {t.items.length} items
                </span>
              </button>
            )
          })}
        </div>

        {active && <p className="text-sm leading-relaxed text-muted-foreground">{active.description}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xs tabular text-muted-foreground" aria-live="polite">
            <span className="text-foreground">
              {packed}/{state.gear.length}
            </span>{' '}
            packed ·{' '}
            {state.dirty ? (
              <span className="text-primary">Unsaved changes</span>
            ) : state.savedAt ? (
              `Saved ${formatTime(state.savedAt)} UTC`
            ) : (
              'Template defaults'
            )}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={resetGear}>
              <RotateCcw aria-hidden />
              Reset
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving || !state.dirty}>
              <Save aria-hidden />
              {saving ? 'Saving…' : 'Save checklist'}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-px bg-border md:grid-cols-2">
        {gearCategories.map((c) => (
          <GearCategoryGroup key={c.id} category={c} items={state.gear.filter((i) => i.category === c.id)} />
        ))}
      </div>

      <AddGearForm />
    </Panel>
  )
}

function GearCategoryGroup({
  category,
  items,
}: {
  category: (typeof gearCategories)[number]
  items: GearItem[]
}) {
  const { togglePacked, setQuantity, removeItem, setAllPacked } = useProtocols()
  const Icon = category.icon
  const allPacked = items.length > 0 && items.every((i) => i.packed)

  return (
    <section aria-labelledby={`gear-${category.id}`} className="flex flex-col bg-card">
      <header className="flex items-center justify-between gap-2 bg-panel-raised px-5 py-2">
        <h3 id={`gear-${category.id}`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Icon className="size-4 text-primary" aria-hidden />
          {category.label}
        </h3>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => setAllPacked(category.id, !allPacked)}
            className="rounded px-1 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {allPacked ? 'Unpack all' : 'Pack all'}
          </button>
        )}
      </header>
      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">No items in this category.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-5 py-3">
              <CheckToggle
                checked={item.packed}
                onToggle={() => togglePacked(item.id)}
                label={`${item.name} — ${item.packed ? 'mark unpacked' : 'mark packed'}`}
                tone={item.required && !item.packed ? 'critical' : 'primary'}
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className={cn('truncate text-sm font-medium', item.packed ? 'text-muted-foreground' : 'text-foreground')}>
                  {item.name}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {item.required ? 'Required' : 'Optional'}
                  {item.tag && ` · ${item.tag}`}
                </span>
              </div>
              <div className="flex items-center rounded-md border border-border" role="group" aria-label={`${item.name} quantity`}>
                <button
                  type="button"
                  onClick={() => setQuantity(item.id, item.quantity - 1)}
                  disabled={item.quantity <= 1}
                  className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40"
                  aria-label={`Decrease ${item.name}`}
                >
                  <Minus className="size-3.5" aria-hidden />
                </button>
                <span className="min-w-14 text-center font-mono text-sm tabular text-foreground" aria-live="polite">
                  {item.quantity}
                  <span className="text-xs text-muted-foreground"> {item.unit}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(item.id, item.quantity + 1)}
                  className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                  aria-label={`Increase ${item.name}`}
                >
                  <Plus className="size-3.5" aria-hidden />
                </button>
              </div>
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Remove ${item.name}`}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function AddGearForm() {
  const { addItem } = useProtocols()
  const [name, setName] = useState('')
  const [category, setCategory] = useState<GearCategory>('technical')
  const [quantity, setQuantity] = useState(1)
  const [unit, setUnit] = useState('pcs')
  const [required, setRequired] = useState(true)

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    addItem({
      name: trimmed.slice(0, 80),
      category,
      quantity: Math.max(1, Math.min(999, Math.round(quantity) || 1)),
      unit: unit.trim().slice(0, 12) || 'pcs',
      required,
    })
    setName('')
    setQuantity(1)
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 border-t border-border px-5 py-4" aria-label="Add equipment">
      <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Add equipment</span>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_5rem_5rem_auto_auto]">
        <label className="sr-only" htmlFor="gear-name">
          Equipment name
        </label>
        <input
          id="gear-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Spare headlamp"
          maxLength={80}
          className={fieldClass}
          required
        />
        <label className="sr-only" htmlFor="gear-category">
          Category
        </label>
        <select
          id="gear-category"
          value={category}
          onChange={(e) => setCategory(e.target.value as GearCategory)}
          className={fieldClass}
        >
          {gearCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="gear-qty">
          Quantity
        </label>
        <input
          id="gear-qty"
          type="number"
          min={1}
          max={999}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className={cn(fieldClass, 'font-mono tabular')}
        />
        <label className="sr-only" htmlFor="gear-unit">
          Unit
        </label>
        <input
          id="gear-unit"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          maxLength={12}
          className={fieldClass}
        />
        <label className="flex items-center gap-2 px-1 text-sm text-foreground">
          <input
            type="checkbox"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
            className="size-4 accent-primary"
          />
          Required
        </label>
        <Button type="submit" disabled={!name.trim()} className="h-10">
          <Plus aria-hidden />
          Add
        </Button>
      </div>
    </form>
  )
}
