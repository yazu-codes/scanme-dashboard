<script setup>
import { computed, ref } from 'vue'

import Button from 'primevue/button'
import Message from 'primevue/message'

import { getFees, setFeeRate } from '@/services/orderingApi'
import { formatCents, toDateInput } from '@/utils/orderUtils'

const props = defineProps({
  token: { type: String, default: null },
  menus: { type: Array, default: () => [] },
})

const monthKey = offset => {
  const now = new Date()
  return toDateInput(new Date(now.getFullYear(), now.getMonth() + offset, 1)).slice(0, 7)
}
const monthName = key =>
  new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
const formatPercent = value =>
  `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)}%`

const months = Array.from({ length: 13 }, (_, i) => monthKey(-i))
const month = ref(months[0])
const report = ref(null)
const loading = ref(false)
const error = ref(null)
let run = 0

async function load() {
  const current = ++run
  loading.value = true
  error.value = null

  try {
    const result = await getFees(props.token, month.value)
    if (current === run) report.value = result
  } catch (err) {
    if (current !== run) return
    report.value = null
    error.value = err.message
  } finally {
    if (current === run) loading.value = false
  }
}

load()

const menuName = id =>
  props.menus.find(menu => menu.id === id)?.menu_owner?.menu_owner_name ||
  report.value?.menus.find(row => row.menu_id === id)?.menu_name ||
  `Menu #${id}`

const nextText = next =>
  next &&
  `${next.percent === null ? 'default' : formatPercent(next.percent)} from ${monthName(next.from)}`

/*
|--------------------------------------------------------------------------
| Changing a rate
|--------------------------------------------------------------------------
*/

const target = ref(0) // 0 is the default for all menus
const percent = ref('')
const start = ref(months[0])
const saving = ref(false)
const saved = ref(null)
const saveError = ref(null)

const starts = [months[0], monthKey(1)]

const targets = computed(() => [
  { value: 0, label: 'All menus (default)' },
  ...props.menus
    .map(menu => ({ value: menu.id, label: menuName(menu.id) }))
    .sort((a, b) => a.label.localeCompare(b.label)),
])

async function save(value) {
  saving.value = true
  saved.value = null
  saveError.value = null

  try {
    await setFeeRate(props.token, {
      menuId: target.value,
      percent: value,
      from: start.value,
    })
    const who = target.value ? menuName(target.value) : 'All menus without their own fee'
    saved.value = `${who}: ${value === null ? 'default fee' : formatPercent(value)} from ${monthName(start.value)}.`
    percent.value = ''
    await load()
  } catch (err) {
    saveError.value = err.message
  } finally {
    saving.value = false
  }
}

function submit() {
  // People type 7,5 as well as 7.5.
  const text = String(percent.value).trim().replace(',', '.').replace(/%$/, '')
  const value = Number(text)

  if (!/^\d+(\.\d{1,2})?$/.test(text) || value > 100) {
    saved.value = null
    saveError.value = 'Enter a percentage between 0 and 100, for example 7.5.'
    return
  }
  save(value)
}

function edit(row) {
  target.value = row.menu_id
  percent.value = row.own ? String(row.percent) : ''
  saved.value = null
  saveError.value = null
}
</script>

<template>
  <section class="fees">
    <label class="fees-month">
      Month
      <select v-model="month" @change="load">
        <option v-for="key in months" :key="key" :value="key">{{ monthName(key) }}</option>
      </select>
    </label>

    <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
    <div v-if="loading && !report" class="empty-panel">Loading...</div>

    <div v-if="report" :class="{ 'is-loading': loading }">
      <p class="fees-total">
        <strong>{{ formatCents(report.fee_cents, report.currency) }}</strong>
        <span>
          {{ report.closed ? 'to collect' : 'to collect so far' }}, from
          {{ formatCents(report.total_cents, report.currency) }} revenue
        </span>
      </p>
      <p class="fees-hint">
        Default fee: {{ formatPercent(report.default_percent) }}<template v-if="report.default_next">, {{ nextText(report.default_next) }}</template>.
        Nothing is charged automatically.
      </p>

      <div v-if="report.menus.length" class="fees-table">
        <table class="simple-table">
          <thead>
            <tr>
              <th>Menu</th>
              <th class="number">Orders</th>
              <th class="number">Revenue</th>
              <th class="number">Fee</th>
              <th class="number">To collect</th>
              <th><span class="sr-only">Change</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in report.menus" :key="row.menu_id">
              <td>
                {{ row.menu_name || menuName(row.menu_id) }}
                <small v-if="row.next">{{ nextText(row.next) }}</small>
              </td>
              <td class="number">{{ row.orders }}</td>
              <td class="number">{{ formatCents(row.total_cents, report.currency) }}</td>
              <td class="number">
                {{ formatPercent(row.percent) }}
                <small>{{ row.own ? 'own' : 'default' }}</small>
              </td>
              <td class="number"><b>{{ formatCents(row.fee_cents, report.currency) }}</b></td>
              <td>
                <Button label="Change" text size="small" :aria-label="`Change the fee of ${row.menu_name || menuName(row.menu_id)}`" @click="edit(row)" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-panel">No revenue in this month.</div>
    </div>

    <form class="fees-form" @submit.prevent="submit">
      <h3>Set a fee</h3>
      <label>
        For
        <select v-model="target">
          <option v-for="option in targets" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
      </label>
      <label>
        Percent of revenue
        <input v-model="percent" inputmode="decimal" placeholder="7.5" autocomplete="off">
      </label>
      <label>
        Starting
        <select v-model="start">
          <option v-for="key in starts" :key="key" :value="key">{{ monthName(key) }}</option>
        </select>
      </label>
      <Button type="submit" label="Save" size="small" :loading="saving" />
      <Button
        v-if="target"
        type="button"
        label="Use the default"
        size="small"
        text
        :disabled="saving"
        @click="save(null)"
      />
      <p class="fees-hint">
        A fee counts for the whole month it starts in, also for orders that were
        already placed, and until you change it. Months that are over don't change.
      </p>
      <p v-if="saveError" class="fees-error" role="alert">{{ saveError }}</p>
      <p v-if="saved" class="fees-saved" role="status">Saved. {{ saved }}</p>
    </form>
  </section>
</template>

<style scoped>
.fees select,
.fees input {
  min-height: 38px;
  max-width: 100%;
  padding: 6px 8px;
  border: 1px solid #9ca3af;
  border-radius: 6px;
  background: #fff;
  font: inherit;
}

.fees-month {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}

.is-loading {
  opacity: 0.5;
}

.fees-total {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
}

.fees-total strong {
  font-size: 2rem;
}

.fees-hint {
  margin: 4px 0 14px;
  color: #6b7280;
  font-size: 0.875rem;
}

.fees-table {
  overflow-x: auto;
}

.fees-table small {
  display: block;
  color: #6b7280;
}

.number {
  text-align: right !important;
  font-variant-numeric: tabular-nums;
}

.fees-form {
  margin-top: 22px;
  padding: 14px 16px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
}

.fees-form h3,
.fees-form p {
  flex: 1 0 100%;
  margin: 0;
}

.fees-form h3 {
  font-size: 1rem;
  font-weight: 600;
}

.fees-form label {
  display: grid;
  gap: 4px;
  min-width: 0;
  font-size: 0.875rem;
}

.fees-form input {
  width: 9rem;
}

.fees-error {
  color: #b91c1c;
}

.fees-saved {
  color: #166534;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
