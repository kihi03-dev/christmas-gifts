import { supabase } from './supabase'

export interface Todo {
  id: string; season_id: string; slot_id: string | null; item_id: string | null
  title: string; due_date: string | null; done: boolean; sort: number; created_at: string
}

function ok<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new Error(res.error.message)
  return res
}

/** All to-dos for a season (empty if the to-do table hasn't been created yet). */
export async function loadTodos(seasonId: string): Promise<Todo[]> {
  const { data, error } = await supabase.from('todos').select('*').eq('season_id', seasonId).order('sort').order('created_at')
  return error ? [] : (data as Todo[])
}

export async function addTodo(t: { season_id: string; title: string; slot_id?: string | null; item_id?: string | null; due_date?: string | null }) {
  ok(await supabase.from('todos').insert({ ...t, title: t.title.trim() }))
}

export async function updateTodo(id: string, patch: Partial<Pick<Todo, 'title' | 'due_date' | 'done' | 'slot_id' | 'item_id'>>) {
  const extra = patch.done === undefined ? {} : { done_at: patch.done ? new Date().toISOString() : null }
  ok(await supabase.from('todos').update({ ...patch, ...extra }).eq('id', id))
}

export async function deleteTodo(id: string) {
  ok(await supabase.from('todos').delete().eq('id', id))
}

/** Sort: overdue / soonest due first, then undated, oldest first. */
export const byDue = (a: Todo, b: Todo) =>
  (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.created_at.localeCompare(b.created_at)
