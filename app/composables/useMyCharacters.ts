import { cleanCode } from '#shared/characters/links'

const KEY = 'cod_characters'
interface MyCharacter { code: string, name: string }

/** The characters whose pages were opened on this device, last opened first. */
export function useMyCharacters() {
  const mine = ref<MyCharacter[]>([])
  function save(list: MyCharacter[]) {
    mine.value = list
    local.set(KEY, list)
  }
  const others = (code: string) => mine.value.filter(c => c.code !== code)
  onMounted(() => { mine.value = local.get<MyCharacter[]>(KEY, []).filter(c => cleanCode(c.code)) })

  return {
    mine,
    remember: (c: MyCharacter) => save([c, ...others(c.code)]),
    forget: (code: string) => save(others(code)),
  }
}
