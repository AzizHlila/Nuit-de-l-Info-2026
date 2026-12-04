import Panel from '../../components/common/Panel.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import Tag from '../../components/common/Tag.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { GEAR_CATEGORIES, GEAR_DURATIONS } from '../../data/gear.js'
import { cn } from '../../utils/cn.js'

const MAX_STOCK = 99

function StockControl({ item, onChange }) {
  const decrement = () => onChange(Math.max(0, item.packed - 1))
  const increment = () => onChange(Math.min(MAX_STOCK, item.packed + 1))

  return (
    <div className="flex items-center gap-2" role="group" aria-label={`${item.label} quantity`}>
      <button
        type="button"
        onClick={decrement}
        disabled={item.packed <= 0}
        aria-label={`Remove one ${item.unit ?? 'unit'} of ${item.label}`}
        className="size-9 rounded-md border border-border text-lg text-foreground hover:bg-panel disabled:cursor-not-allowed disabled:text-muted"
      >
        −
      </button>
      <span className="min-w-12 text-center font-mono text-lg tabular-nums text-foreground" aria-live="polite">
        {item.packed}
      </span>
      <button
        type="button"
        onClick={increment}
        disabled={item.packed >= MAX_STOCK}
        aria-label={`Add one ${item.unit ?? 'unit'} of ${item.label}`}
        className="size-9 rounded-md border border-border text-lg text-foreground hover:bg-panel disabled:cursor-not-allowed disabled:text-muted"
      >
        +
      </button>
    </div>
  )
}

function GearRow({ item, onPack }) {
  const isConsumable = item.kind === 'consumable'
  const statusLabel = item.satisfied ? 'Ready' : item.essential ? 'Short' : 'Optional'
  const statusTone = item.satisfied ? 'nominal' : item.essential ? 'critical' : 'standby'

  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="min-w-0">
        <p className="text-base font-medium break-words text-foreground">{item.label}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-base text-muted">
          {isConsumable ? `Need ${item.required} ${item.unit}` : 'One unit required'}
          {item.essential && <Tag>Essential</Tag>}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusBadge status={statusTone} label={statusLabel} />
        {isConsumable ? (
          <StockControl item={item} onChange={(value) => onPack(item.id, value)} />
        ) : (
          <label className="flex cursor-pointer items-center gap-2 text-base text-foreground">
            <input
              type="checkbox"
              checked={item.packed >= 1}
              onChange={(event) => onPack(item.id, event.target.checked ? 1 : 0)}
              className="size-5 accent-accent"
            />
            Packed
          </label>
        )}
      </div>
    </li>
  )
}

export default function GearPreparation({ report }) {
  const { state, setGearPacked, setGearDuration } = useMission()
  const itemsByCategory = (categoryId) => report.items.filter((item) => item.categoryId === categoryId)

  return (
    <section aria-labelledby="gear-heading">
      <SectionHeader
        id="gear-heading"
        eyebrow="Section D"
        title="Gear preparation"
        description="Choose the raid length. Consumables scale with the duration; equipment needs one unit each."
      />

      <fieldset className="mb-6 flex flex-wrap items-center gap-3">
        <legend className="mb-2 text-base text-muted">Planned raid duration</legend>
        {GEAR_DURATIONS.map((days) => {
          const selected = state.gear.duration === days
          return (
            <label
              key={days}
              className={cn(
                'cursor-pointer rounded-md border px-4 py-2 text-base font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-info',
                selected ? 'border-accent text-accent' : 'border-border text-muted hover:text-foreground',
              )}
            >
              <input
                type="radio"
                name="raid-duration"
                value={days}
                checked={selected}
                onChange={() => setGearDuration(days)}
                className="sr-only"
              />
              {days} {days === 1 ? 'day' : 'days'}
            </label>
          )
        })}
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {GEAR_CATEGORIES.map((category) => (
          <Panel as="article" key={category.id} aria-labelledby={`${category.id}-gear-title`} className="flex flex-col">
            <h3 id={`${category.id}-gear-title`} className="text-lg font-semibold text-foreground">
              {category.title}
            </h3>
            <ul className="mt-1 divide-y divide-border">
              {itemsByCategory(category.id).map((item) => (
                <GearRow key={item.id} item={item} onPack={setGearPacked} />
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </section>
  )
}
