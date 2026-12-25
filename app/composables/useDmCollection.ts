import type { Saved } from '#shared/dm/collection'

/** `editing` while adding one. */
export const NEW_ITEM = 'new'

/** The DM's own things (random lists, spells) on a page: loads them, and adds, changes and deletes them one at a time. */
export function useDmCollection<T extends Saved & { name: string }>(api: string, heading: Readonly<Ref<HTMLElement | null>>) {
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

  /** Every change answers with all of them. */
  async function send(url: string, method: 'POST' | 'PUT' | 'DELETE', body?: object) {
    if (busy.value) return
    busy.value = true
    error.value = ''
    try {
      items.value = await $fetch<T[]>(url, { method, body })
      if (method !== 'DELETE') editing.value = ''
      // The button goes away with its form or item, so the focus moves to the heading
      heading.value?.focus()
    }
    catch (e) { error.value = errorText(e) }
    finally { busy.value = false }
  }

  const save = (input: object) => editing.value === NEW_ITEM ? send(api, 'POST', input) : send(`${api}/${editing.value}`, 'PUT', input)
  function remove(item: T) {
    if (window.confirm(`Delete ${item.name}? This can't be undone.`)) send(`${api}/${item.id}`, 'DELETE')
  }

  return { items, error, busy, editing, edit, save, remove }
}
