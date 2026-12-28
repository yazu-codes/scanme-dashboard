import { onBeforeUnmount, ref, watch } from 'vue'

import { listOrders } from '@/services/orderingApi'

const POLL_MS = 10_000
const SOUND_KEY = 'menu-dashboard:order-sound'

/*
 * Keeps the list of orders that wait for a decision up to date for as long as
 * the dashboard is open, and plays a sound when a new one arrives.
 *
 * token:   ref with the JWT
 * enabled: ref, polling only runs while it is true
 */
export function usePendingOrders({ token, enabled }) {
  const orders = ref([])
  const count = ref(0)
  const loaded = ref(false)
  const error = ref(null)
  const soundOn = ref(readSound())

  let timer = null
  let known = null
  let run = 0
  let audio = null

  async function refresh() {
    clearTimeout(timer)
    if (!enabled.value) return

    const current = ++run
    let again = true

    try {
      const list = await listOrders(token.value, {
        status: 'pending',
        limit: 200,
      })
      if (current !== run) return

      const ids = list.orders.map(order => order.id)
      if (known && ids.some(id => !known.has(id))) beep()
      known = new Set(ids)

      orders.value = list.orders
      count.value = list.pending_count
      loaded.value = true
      error.value = null
    } catch (err) {
      if (current !== run) return
      error.value = err.message
      // Asking again with the same expired token can't work. Logging out here
      // would throw away unsaved menu changes, so that is left to the user.
      again = err.status !== 401
    }

    if (again) timer = setTimeout(refresh, POLL_MS)
  }

  function stop() {
    run += 1
    clearTimeout(timer)
    known = null
    orders.value = []
    count.value = 0
    loaded.value = false
    error.value = null
  }

  function beep() {
    if (!soundOn.value) return

    try {
      audio ||= new AudioContext()
      // Browsers keep sound off until the page has been clicked once.
      audio.resume()
      for (const [delay, frequency] of [[0, 880], [0.18, 1175]]) {
        const tone = audio.createOscillator()
        const volume = audio.createGain()
        const start = audio.currentTime + delay
        tone.frequency.value = frequency
        volume.gain.setValueAtTime(0.25, start)
        volume.gain.exponentialRampToValueAtTime(0.001, start + 0.35)
        tone.connect(volume).connect(audio.destination)
        tone.start(start)
        tone.stop(start + 0.35)
      }
    } catch {
      // No sound available, the badge still shows the order.
    }
  }

  function toggleSound() {
    soundOn.value = !soundOn.value
    try {
      window.localStorage.setItem(SOUND_KEY, soundOn.value ? '1' : '0')
    } catch {
      // Storage disabled, the choice lasts until the page is closed.
    }
    beep()
  }

  watch(
    [enabled, token],
    () => {
      stop()
      refresh()
    },
    { immediate: true }
  )

  onBeforeUnmount(stop)

  return { orders, count, loaded, error, soundOn, toggleSound, refresh }
}

function readSound() {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== '0'
  } catch {
    return true
  }
}
