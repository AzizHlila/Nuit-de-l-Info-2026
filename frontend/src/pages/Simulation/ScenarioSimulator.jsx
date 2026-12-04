import Panel from '../../components/common/Panel.jsx'
import ScenarioButton from '../../components/common/ScenarioButton.jsx'
import SectionHeader from '../../components/common/SectionHeader.jsx'
import { useMission } from '../../context/MissionContext.jsx'
import { SCENARIOS } from '../../data/scenarios.js'
import { MISSION_STATE_META } from '../../utils/status.js'
import { cn } from '../../utils/cn.js'

const MISSION_STATE_IDS = Object.keys(MISSION_STATE_META)

export default function ScenarioSimulator() {
  const { state, triggerScenario, setMissionState, resetSimulation } = useMission()

  return (
    <Panel aria-labelledby="scenario-heading">
      <SectionHeader
        id="scenario-heading"
        eyebrow="Scenario controls"
        title="Trigger a scenario"
        description="Each scenario updates sensors, subsystems, alerts and the escalation path together."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SCENARIOS.map((scenario) => (
          <ScenarioButton
            key={scenario.id}
            scenario={scenario}
            active={state.activeScenario === scenario.id}
            onTrigger={triggerScenario}
          />
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-border pt-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-base text-muted">Explorer state</legend>
          <div className="flex flex-wrap gap-2">
            {MISSION_STATE_IDS.map((id) => {
              const selected = state.missionState === id
              return (
                <label
                  key={id}
                  className={cn(
                    'cursor-pointer rounded-md border px-4 py-2 text-base font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-info',
                    selected ? 'border-accent text-accent' : 'border-border text-muted hover:text-foreground',
                  )}
                >
                  <input
                    type="radio"
                    name="mission-state"
                    value={id}
                    checked={selected}
                    onChange={() => setMissionState(id)}
                    className="sr-only"
                  />
                  {MISSION_STATE_META[id].label}
                </label>
              )
            })}
          </div>
        </fieldset>

        <button
          type="button"
          onClick={resetSimulation}
          className="rounded-md border border-border px-4 py-2 text-base font-medium text-foreground transition-colors hover:bg-panel"
        >
          Reset simulation
        </button>
      </div>
    </Panel>
  )
}
