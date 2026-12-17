export type ItemStatus = 'idea' | 'chosen' | 'bought' | 'ordered' | 'arrived' | 'wrapped'
export type PurchaseRoute = 'store' | 'online'
export type PersonRole =
  | 'Kid' | 'Parent' | 'Grandparent' | 'Hill Cousin' | 'Thatcher Cousin' | 'Ministering' | 'One-off'

export interface Person { id: string; name: string; role: PersonRole; retired: boolean; sort: number }
export interface Store { id: string; name: string }
export interface HidingSpot { id: string; name: string; sort: number }
export interface GiftGroup { id: string; name: string; category: string; sort: number }

export interface Season {
  id: string; year: number; budget: number | null
  shop_by: string | null; wrap_by: string | null; is_active: boolean
}

export interface Slot {
  id: string; season_id: string; group_id: string; recipient_id: string
  slot_name: string; due_date: string | null; done: boolean; done_at: string | null; sort: number
  ready: boolean
  giver_ids: string[]
}

export interface Item {
  id: string; season_id: string; title: string; status: ItemStatus
  link: string | null; photo_path: string | null; notes: string | null
  price: number | null; quantity: number; purchase_route: PurchaseRoute | null
  expected_arrival: string | null; hidden_location: string | null; carried_from_year: number | null
  bought_at: string | null
  maybe_for: string[]
  slot_ids: string[]; store_ids: string[]
}

/** Lookup maps for reference data. */
export interface Reference {
  people: Map<string, Person>
  groups: Map<string, GiftGroup>
  stores: Map<string, Store>
  hidingSpots: HidingSpot[]
}
