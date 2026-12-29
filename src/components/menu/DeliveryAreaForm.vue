<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { searchAddress } from '@/services/orderingApi'

const props = defineProps({
  /* { lat, lng, radius_km } or null; radius_km 0 = no limit */
  area: { type: Object, default: null },
  /* async (area | null) => void, throws when it can't be saved */
  save: { type: Function, required: true },
})

const BULGARIA = { lat: 42.7, lng: 25.3 }
const DEFAULT_KM = 5

const point = ref(null)
const radius = ref(DEFAULT_KM)
const query = ref('')
const places = ref([])
const note = ref(null)
const searching = ref(false)
const saving = ref(false)
const error = ref(null)
const mapFailed = ref(false)
const box = ref(null)

let leaflet = null
let map = null
let marker = null
let circle = null

const draft = computed(() =>
  point.value
    ? { ...point.value, radius_km: Number(radius.value) || 0 }
    : null
)

const same = (a, b) =>
  (!a && !b) ||
  Boolean(a && b && a.lat === b.lat && a.lng === b.lng && a.radius_km === b.radius_km)

const changed = computed(() => !same(draft.value, props.area))

function reset() {
  point.value = props.area
    ? { lat: props.area.lat, lng: props.area.lng }
    : null
  radius.value = props.area ? props.area.radius_km : DEFAULT_KM
}

reset()

onMounted(async () => {
  try {
    const [module] = await Promise.all([
      import('leaflet'),
      import('leaflet/dist/leaflet.css'),
    ])
    if (!box.value) return
    leaflet = module.default || module
  } catch {
    mapFailed.value = true
    return
  }

  map = leaflet
    .map(box.value, { scrollWheelZoom: false })
    .setView(point.value || BULGARIA, point.value ? 13 : 7)
  map.attributionControl.setPrefix(false)
  leaflet
    .tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    })
    .addTo(map)
  map.on('click', event => put(event.latlng.wrap()))
  draw()
  if (circle) fit()
})

onBeforeUnmount(() => map?.remove())

function put({ lat, lng }) {
  point.value = { lat, lng }
  places.value = []
  note.value = null
}

function draw() {
  if (!map) return

  marker?.remove()
  circle?.remove()
  marker = circle = null

  if (!point.value) return

  marker = leaflet
    .marker(point.value, {
      draggable: true,
      icon: leaflet.divIcon({
        className: '',
        html: '<i class="pi pi-map-marker" style="font-size:34px;color:#c81e1e"></i>',
        iconSize: [34, 34],
        iconAnchor: [17, 33],
      }),
    })
    .addTo(map)
  marker.on('dragend', () => put(marker.getLatLng()))

  if (radius.value > 0) {
    circle = leaflet
      .circle(point.value, {
        radius: radius.value * 1000,
        color: '#111827',
        weight: 2,
        fillOpacity: 0.06,
        interactive: false,
      })
      .addTo(map)
  }
}

const fit = () => map?.fitBounds(circle.getBounds(), { animate: false })

watch([point, radius], draw)

watch(
  () => props.area,
  (value, before) => {
    if (same(draft.value, before)) reset()
  }
)

function go(place) {
  put(place)
  map?.setView(point.value, 16, { animate: false })
}

async function find() {
  searching.value = true
  note.value = null
  places.value = []

  try {
    const found = await searchAddress(query.value)

    if (found.length === 1) {
      go(found[0])
      if (found[0].precision !== 'building') {
        note.value = 'Only the street or area was found. Drag the pin to the exact place.'
      }
    } else if (found.length) {
      places.value = found
    } else {
      note.value = 'Not found. Click the place on the map instead.'
    }
  } catch (err) {
    note.value = `${err.message} Click the place on the map instead.`
  } finally {
    searching.value = false
  }
}

async function submit(area) {
  saving.value = true
  error.value = null

  try {
    await props.save(area)
    if (!area) reset()
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="delivery-area" aria-label="Location and delivery area">
    <strong>Location and delivery area</strong>
    <p>
      Guests' maps open here and look for addresses nearby first. Outside the
      circle they get a warning, but can still order.
    </p>

    <form class="search" @submit.prevent="find">
      <input
        v-model="query"
        type="search"
        placeholder="Address of the restaurant, with the town"
        aria-label="Address of the restaurant"
      >
      <button type="submit" :disabled="searching || query.trim().length < 3">
        {{ searching ? 'Searching…' : 'Find' }}
      </button>
    </form>

    <ul v-if="places.length">
      <li v-for="place in places" :key="place.address">
        <button type="button" class="link" @click="go(place)">
          {{ place.address }}
        </button>
      </li>
    </ul>
    <p v-if="note" role="status">{{ note }}</p>

    <p v-if="mapFailed" class="error" role="alert">
      The map can't be loaded. Reload the page and try again.
    </p>
    <div v-else ref="box" class="map" />

    <label class="radius">
      <span>Delivers up to</span>
      <input v-model.number="radius" type="range" min="0" max="30" step="0.5" @change="circle && fit()">
      <output>{{ radius > 0 ? `${radius} km` : 'no limit' }}</output>
    </label>

    <footer>
      <button
        type="button"
        class="save"
        :disabled="saving || !changed || !draft"
        @click="submit(draft)"
      >
        {{ saving ? 'Saving…' : 'Save location' }}
      </button>
      <button
        v-if="area"
        type="button"
        class="link"
        :disabled="saving"
        @click="submit(null)"
      >
        Remove location
      </button>
      <span v-if="!point">Click the map to place the restaurant.</span>
      <span v-else-if="changed && !saving">Not saved yet</span>
    </footer>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
.delivery-area {
  flex: 1 0 100%;
  min-width: 0;
  padding-top: 16px;
  border-top: 1px solid #e5e7eb;
}

p,
footer span {
  margin: 6px 0 10px;
  color: #6b7280;
}

ul {
  list-style: none;
  margin: 0 0 8px;
  padding: 0;
}

.search {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.search input {
  flex: 1 1 auto;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #fff;
  color: inherit;
  font: inherit;
}

.map {
  height: 320px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  isolation: isolate; /* Leaflet's own z-indexes stay inside */
}

.radius {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 0;
}

.radius input {
  flex: 1 1 auto;
  max-width: 360px;
  min-width: 0;
}

footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}

.search button,
.save {
  min-height: 38px;
  padding: 0 16px;
  border: none;
  border-radius: 8px;
  background: #111827;
  color: #fff;
  font: inherit;
  cursor: pointer;
}

button:disabled {
  opacity: 0.45;
  cursor: default;
}

.link {
  min-height: 32px;
  padding: 0;
  border: none;
  background: none;
  color: #4b5563;
  font: inherit;
  text-align: left;
  text-decoration: underline;
  cursor: pointer;
}

.delivery-area .error {
  color: #b91c1c;
}
</style>
