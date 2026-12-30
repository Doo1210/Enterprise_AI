import { ref } from 'vue'
import { defaultAppearance, platformNameLimit } from './organizationAppearance'

const key = 'enterpriseai.appearance.name'

const logoKey = 'enterpriseai.appearance.logo'

type Logos = Pick<typeof defaultAppearance, 'logo' | 'squareLogo'>

function readLogos(): Logos {
  const image = (value: unknown) => typeof value === 'string' && /^data:image\/(?:png|jpeg|webp|svg\+xml);base64,/.test(value) ? value : ''
  try {
    const stored = localStorage.getItem(logoKey)
    // 兼容原先单独保存的横版图片。
    if (stored?.startsWith('data:')) return { logo: image(stored), squareLogo: '' }
    if (stored) {
      const pair = JSON.parse(stored)
      return { logo: image(pair.logo), squareLogo: image(pair.squareLogo) }
    }
  } catch { /* 无法读取时使用默认图标。 */ }
  return { logo: '', squareLogo: '' }
}

export const platformLogos = ref(readLogos())

export function savePlatformLogos({ logo, squareLogo }: Logos) {
  if (logo === platformLogos.value.logo && squareLogo === platformLogos.value.squareLogo) return true
  try {
    if (logo || squareLogo) localStorage.setItem(logoKey, JSON.stringify({ logo, squareLogo }))
    else localStorage.removeItem(logoKey)
  } catch { return false }
  platformLogos.value = { logo, squareLogo }
  return true
}

function readName() {
  try {
    const name = localStorage.getItem(key)?.trim()
    if (name && name.length <= platformNameLimit) return name
  } catch { /* 浏览器禁用存储时使用默认名称。 */ }
  return defaultAppearance.name
}

export const platformName = ref(readName())

export function savePlatformName(name: string) {
  platformName.value = name.trim()
  try {
    if (platformName.value === defaultAppearance.name) localStorage.removeItem(key)
    else localStorage.setItem(key, platformName.value)
  } catch { /* 无法写入时仍在本页生效。 */ }
}

window.addEventListener('storage', event => {
  if (event.key === logoKey || event.key === null) platformLogos.value = readLogos()
  if (event.key === key || event.key === null) platformName.value = readName()
})
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    platformName.value = readName()
    platformLogos.value = readLogos()
  }
})
