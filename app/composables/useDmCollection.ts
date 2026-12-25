import type { Saved } from '#shared/dm/collection'

/** `editing` while adding one. */
export const NEW_ITEM = 'new'

/** The DM's own things (random lists, spells) on a page: loads them, and adds, changes and deletes them one at a time. */
export function useDmCollection<T extends Saved & { name: string, group?: string }>(api: string, heading: Readonly<Ref<HTMLElement | null>>) {
  const { loggedIn } = useUserSession()
  const items = ref<T[] | null>(null) as Ref<T[] | null>
  const error = ref('')
  const busy = ref(false)
  /** The id of the one being changed, or NEW_ITEM. */
  const editing = ref('')

  onMounted(async () => {
    if (!loggedIn.value) return
    try { items.value = await $fetch<T[]>(api) }
    catch (e) { error.value = errorText(e) }
  })

  function edit(id: string) {
    error.value = ''
    editing.value = id
  }

  /** Every change answers with all of them. True once it's saved. */
  async function send(url: string, method: 'POST' | 'PUT' | 'DELETE', body?: object) {
    if (busy.value) return
    busy.value = true
    error.value = ''
    try {
      items.value = await $fetch<T[]>(url, { method, body })
      if (method !== 'DELETE') editing.value = ''
      // The button goes away with its form or item, so the focus moves to the heading
      heading.value?.focus()
      return true
    }
    catch (e) { error.value = errorText(e) }
    finally { busy.value = false }
  }

  const add = (input: object) => send(api, 'POST', input)
  const save = (input: object) => editing.value === NEW_ITEM ? add(input) : send(`${api}/${editing.value}`, 'PUT', input)
  const removeNow = (id: string) => send(`${api}/${encodeURIComponent(id)}`, 'DELETE')
  function remove(item: T) {
    if (window.confirm(`Delete ${item.name}? This can't be undone.`)) removeNow(item.id)
  }

  let ordering = false
  /** Shows a new order right away, then saves it. Moves made while one is saving are saved after it, together. */
  async function reorder(next: T[]) {
    if (busy.value && !ordering) return
    let saved = items.value
    items.value = next
    if (ordering) return
    ordering = busy.value = true
    error.value = ''
    try {
      let sent
      do {
        sent = items.value
        saved = await $fetch<T[]>(`${api}/order`, { method: 'PUT', body: { order: sent.map(({ id, group }) => ({ id, group })) } })
      } while (items.value !== sent)
    }
    catch (e) { error.value = errorText(e) }
    finally {
      items.value = saved
      ordering = busy.value = false
    }
  }

  return { items, error, busy, editing, edit, add, save, remove, removeNow, reorder }
}
