<script setup>
import { computed, ref, watch } from 'vue'

import {
  WEEKDAYS,
  MAX_RANGES,
  editableWeek,
  hasHours,
  isComplete,
  rangeHint,
  sameWeek,
} from '@/utils/orderHours'

const props = defineProps({
  /* "Delivery" */
  label: { type: String, required: true },
  /* { mon: [{ open: '10:00', close: '22:00' }], ... } or nothing */
  hours: { type: Object, default: null },
  /* other types that have hours: [{ label, hours }] */
  copyFrom: { type: Array, default: () => [] },
  /* async (week) => void, throws when it can't be saved */
  save: { type: Function, required: true },
})

const week = ref(editableWeek(props.hours))
const saving = ref(false)
const error = ref(null)

/* Saving another type must not throw away what was changed here. */
watch(
  () => props.hours,
  (value, before) => {
    if (sameWeek(week.value, before)) week.value = editableWeek(value)
  }
)

const changed = computed(() => !sameWeek(week.value, props.hours))
const complete = computed(() => isComplete(week.value))

function add(day) {
  week.value[day].push(
    week.value[day].length
      ? { open: '', close: '' }
      : { open: '10:00', close: '22:00' }
  )
}

function copyToAllDays(day) {
  week.value = editableWeek(
    Object.fromEntries(
      WEEKDAYS.map(({ value }) => [value, week.value[day]])
    )
  )
}

async function submit() {
  saving.value = true
  error.value = null

  try {
    await props.save(week.value)
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="order-hours" @submit.prevent="submit">
    <header>
      <strong>{{ label }} hours</strong>

      <button
        v-for="other in copyFrom"
        :key="other.label"
        type="button"
        class="link"
        @click="week = editableWeek(other.hours)"
      >
        Copy from {{ other.label }}
      </button>
    </header>

    <p v-if="!hasHours(hours)" class="warning" role="status">
      No hours saved yet, so guests can't order this way.
    </p>

    <ul>
      <li v-for="day in WEEKDAYS" :key="day.value">
        <span class="day">{{ day.label }}</span>

        <div class="ranges">
          <span v-if="!week[day.value].length" class="closed">Closed</span>

          <div
            v-for="(range, index) in week[day.value]"
            :key="index"
            class="range"
          >
            <input
              v-model="range.open"
              type="time"
              required
              :aria-label="`${label}, ${day.label}: from`"
            >
            –
            <input
              v-model="range.close"
              type="time"
              required
              :aria-label="`${label}, ${day.label}: to`"
            >
            <button
              type="button"
              class="link remove"
              :aria-label="`Remove these times on ${day.label}`"
              @click="week[day.value].splice(index, 1)"
            >
              <i class="pi pi-times" aria-hidden="true" />
            </button>
            <small v-if="rangeHint(range)">{{ rangeHint(range) }}</small>
          </div>
        </div>

        <div class="actions">
          <button
            v-if="week[day.value].length < MAX_RANGES"
            type="button"
            class="link"
            :aria-label="`Add times on ${day.label}`"
            @click="add(day.value)"
          >
            + Add times
          </button>
          <button
            v-if="week[day.value].length"
            type="button"
            class="link"
            :aria-label="`Use the times of ${day.label} on all days`"
            @click="copyToAllDays(day.value)"
          >
            Use on all days
          </button>
        </div>
      </li>
    </ul>

    <footer>
      <button
        type="submit"
        class="save"
        :disabled="saving || !changed || !complete"
      >
        {{ saving ? 'Saving…' : `Save ${label.toLowerCase()} hours` }}
      </button>
      <span v-if="changed && !saving" class="unsaved">Not saved yet</span>
    </footer>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </form>
</template>

<style scoped>
.order-hours {
  flex: 1 0 100%;
  padding-top: 16px;
  border-top: 1px solid #e5e7eb;
}

header,
footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}

ul {
  list-style: none;
  margin: 8px 0 12px;
  padding: 0;
}

li {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  gap: 4px 12px;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid #f3f4f6;
}

.ranges {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.range {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.range input {
  padding: 6px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  background: #fff;
  color: inherit;
  font: inherit;
}

.range small,
.closed,
.unsaved {
  color: #6b7280;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0 14px;
}

.link {
  min-height: 32px;
  padding: 0;
  border: none;
  background: none;
  color: #4b5563;
  font: inherit;
  font-size: 0.875rem;
  text-decoration: underline;
  cursor: pointer;
}

.remove {
  width: 32px;
  text-decoration: none;
}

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

.save:disabled {
  opacity: 0.45;
  cursor: default;
}

.order-hours .warning {
  margin: 8px 0 0;
  color: #92400e;
}

.order-hours .error {
  margin: 8px 0 0;
  color: #b91c1c;
}

@media (max-width: 640px) {
  li {
    grid-template-columns: 1fr auto;
  }

  .ranges {
    grid-column: 1 / -1;
    grid-row: 2;
  }

  .range input {
    flex: 1 1 0;
    min-width: 0;
    padding-inline: 6px;
  }

  .range small {
    flex: 1 0 100%;
  }
}
</style>
