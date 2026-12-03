import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { loadReference, loadSeasonData, loadSeasons } from './data'
import type { Item, Reference, Season, Slot } from './types'

interface SeasonState {
  loading: boolean
  error?: string
  ref?: Reference
  seasons: Season[]
  active?: Season
  slots: Slot[]
  items: Item[]
  /** Re-fetch everything after a change (no loading flash). */
  reload: () => Promise<void>
}

const Ctx = createContext<SeasonState>({ loading: true, seasons: [], slots: [], items: [], reload: async () => {} })

/** Loads reference data and the active season once and shares it with every screen. */
export function SeasonProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<SeasonState, 'reload'>>({ loading: true, seasons: [], slots: [], items: [] })

  const reload = useCallback(async () => {
    try {
      const [ref, seasons] = await Promise.all([loadReference(), loadSeasons()])
      const active = seasons.find((s) => s.is_active)
      const data = active ? await loadSeasonData(active.id) : { slots: [], items: [] }
      setState({ loading: false, ref, seasons, active, ...data })
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: (e as Error).message }))
    }
  }, [])

  useEffect(() => { reload() }, [reload])
  return <Ctx.Provider value={{ ...state, reload }}>{children}</Ctx.Provider>
}

export const useSeason = () => useContext(Ctx)

/** Items belonging to a slot. */
export const itemsFor = (slotId: string, items: Item[]) => items.filter((i) => i.slot_ids.includes(slotId))
