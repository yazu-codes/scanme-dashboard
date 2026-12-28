<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { axisFor } from '@/utils/chartUtils'

const props = defineProps({
  title: { type: String, required: true },
  /* { label: full name, short: name on the axis, value, detail: second line } */
  points: { type: Array, required: true },
  format: { type: Function, required: true },
  /* Shorter numbers for the axis */
  formatTick: { type: Function, default: null },
  whole: Boolean,
})

const active = ref(null)

const axis = computed(() =>
  axisFor(Math.max(0, ...props.points.map(point => point.value)), props.whole)
)

/* As many names under the columns as fit next to each other. */
const names = ref(null)
const width = ref(0)
let observer = null

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    width.value = entry.contentRect.width
  })
  observer.observe(names.value)
})
onBeforeUnmount(() => observer.disconnect())

const every = computed(() => {
  const longest = Math.max(...props.points.map(point => point.short.length))
  const room = Math.max(1, Math.floor(width.value / (longest * 7 + 12)))
  return Math.max(1, Math.ceil(props.points.length / room))
})

const height = value => `${(value / axis.value.top) * 100}%`

/* Keeps the tooltip inside the chart. */
const tooltipStyle = computed(() => {
  const middle = ((active.value + 0.5) / props.points.length) * 100
  return middle > 50
    ? { right: `${100 - middle}%` }
    : { left: `${middle}%` }
})

function onKey(event) {
  const last = props.points.length - 1
  const next = {
    ArrowRight: active.value === null ? 0 : Math.min(last, active.value + 1),
    ArrowLeft: active.value === null ? last : Math.max(0, active.value - 1),
    Home: 0,
    End: last,
  }[event.key]

  if (next === undefined) return
  event.preventDefault()
  active.value = next
}
</script>

<template>
  <figure class="column-chart">
    <figcaption>{{ title }}</figcaption>

    <div class="column-chart-frame">
      <div class="column-chart-axis" aria-hidden="true">
        <span v-for="tick in axis.ticks" :key="tick" :style="{ bottom: height(tick) }">
          {{ (formatTick || format)(tick) }}
        </span>
      </div>

      <div
        class="column-chart-plot"
        tabindex="0"
        role="group"
        :aria-label="`${title}. Use the arrow keys to read the values.`"
        @keydown="onKey"
        @pointerleave="active = null"
        @blur="active = null"
      >
        <i v-for="tick in axis.ticks" :key="tick" class="grid-line" :style="{ bottom: height(tick) }" />

        <div
          v-for="(point, index) in points"
          :key="point.label"
          class="column-band"
          :class="{ active: index === active }"
          @pointerenter="active = index"
          @pointerdown="active = index"
        >
          <b v-if="point.value > 0" :style="{ height: height(point.value) }" />
        </div>

        <div v-if="active !== null && points[active]" class="column-tooltip" :style="tooltipStyle" aria-live="polite">
          <strong>{{ format(points[active].value) }}</strong>
          <span>{{ points[active].label }}</span>
          <span v-if="points[active].detail">{{ points[active].detail }}</span>
        </div>
      </div>

      <div ref="names" class="column-chart-names" aria-hidden="true">
        <span v-for="(point, index) in points" :key="point.label">
          <template v-if="index % every === 0">{{ point.short }}</template>
        </span>
      </div>
    </div>
  </figure>
</template>

<style scoped>
.column-chart {
  margin: 0;
  min-width: 0;
}

.column-chart figcaption {
  margin-bottom: 14px;
  font-weight: 600;
}

.column-chart-frame {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 8px;
  font-size: 12px;
  color: #666;
  font-variant-numeric: tabular-nums;
}

.column-chart-axis {
  position: relative;
  height: 150px;
  min-width: 3.4rem;
}

.column-chart-axis span {
  position: absolute;
  right: 0;
  transform: translateY(50%);
  white-space: nowrap;
}

.column-chart-plot {
  position: relative;
  height: 150px;
  display: flex;
  border-radius: 4px;
}

.column-chart-plot:focus-visible {
  outline: 2px solid #257de0;
  outline-offset: 3px;
}

.grid-line {
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  background: #e5e7eb;
}

.column-band {
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  padding: 0 1px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.column-band b {
  width: 100%;
  max-width: 24px;
  min-height: 2px;
  border-radius: 4px 4px 0 0;
  background: #257de0;
}

.column-band.active b {
  background: #1b5fae;
}

.column-chart-names {
  grid-column: 2;
  display: flex;
  margin-top: 6px;
}

.column-chart-names span {
  flex: 1 1 0;
  width: 0;
  display: flex;
  justify-content: center;
  white-space: nowrap;
}

.column-tooltip {
  position: absolute;
  bottom: calc(100% - 26px);
  z-index: 1;
  padding: 7px 10px;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  white-space: nowrap;
  pointer-events: none;
}

.column-tooltip strong {
  font-size: 14px;
  color: #191919;
}
</style>
