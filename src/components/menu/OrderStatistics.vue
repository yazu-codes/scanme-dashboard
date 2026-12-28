<script setup>
import { computed, ref, watch } from 'vue'

import Button from 'primevue/button'
import Message from 'primevue/message'

import ColumnChart from './ColumnChart.vue'
import RankedBars from './RankedBars.vue'
import { getStatistics } from '@/services/orderingApi'
import { changeSince, formatDuration, groupDays } from '@/utils/chartUtils'
import { ORDER_TYPES, formatCents, toDateInput } from '@/utils/orderUtils'

const props = defineProps({
  token: { type: String, default: null },
  /* null for all menus */
  menuId: { type: Number, default: null },
})

const daysAgo = (now, days) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() - days)

const periods = [
  { label: 'Today', pick: now => [now, now] },
  { label: '7 days', pick: now => [daysAgo(now, 6), now] },
  { label: '30 days', pick: now => [daysAgo(now, 29), now] },
  {
    label: 'This month',
    pick: now => [new Date(now.getFullYear(), now.getMonth(), 1), now],
  },
  {
    label: 'Last month',
    pick: now => [
      new Date(now.getFullYear(), now.getMonth() - 1, 1),
      new Date(now.getFullYear(), now.getMonth(), 0),
    ],
  },
  { label: '12 months', pick: now => [daysAgo(now, 364), now] },
]

const from = ref('')
const to = ref('')
const chosen = ref(null)
const stats = ref(null)
const loading = ref(false)
const error = ref(null)
const asTables = ref(false)
let run = 0

async function load() {
  const current = ++run
  loading.value = true
  error.value = null

  try {
    const result = await getStatistics(props.token, {
      from: from.value,
      to: to.value,
      menuId: props.menuId,
    })
    if (current === run) stats.value = result
  } catch (err) {
    if (current !== run) return
    stats.value = null
    error.value = err.message
  } finally {
    if (current === run) loading.value = false
  }
}

function show(period) {
  const [start, end] = period.pick(new Date())
  from.value = toDateInput(start)
  to.value = toDateInput(end)
  chosen.value = period.label
  load()
}

function showCustom() {
  chosen.value = null
  load()
}

show(periods[2])
watch(() => props.menuId, load)

const count = value => new Intl.NumberFormat().format(value)
const money = cents => formatCents(cents, stats.value.currency)
const wholeMoney = cents =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: stats.value.currency,
    maximumFractionDigits: cents < 1000 ? 2 : 0,
    minimumFractionDigits: 0,
  }).format(cents / 100)
const orders = value => `${count(value)} ${value === 1 ? 'order' : 'orders'}`

const tiles = computed(() => {
  const { totals: now, previous: before } = stats.value
  const answered = now.accepted + now.rejected + now.cancelled

  return [
    {
      label: 'Revenue',
      value: money(now.revenue_cents),
      note: changeSince(now.revenue_cents, before.revenue_cents),
    },
    {
      label: 'Orders',
      value: count(now.orders),
      note: changeSince(now.orders, before.orders),
    },
    {
      label: 'Average order',
      value: now.accepted ? money(now.average_cents) : '–',
      note: now.accepted
        ? changeSince(now.average_cents, before.average_cents)
        : null,
    },
    {
      label: 'Accepted',
      value: answered
        ? `${Math.round(((now.accepted + now.cancelled) / answered) * 100)}%`
        : '–',
      plain: `${count(now.rejected)} rejected, ${count(now.pending)} waiting`,
    },
    {
      label: 'Time to answer',
      value: formatDuration(now.answer_seconds),
      plain: 'typical, from order to answer',
    },
    {
      label: 'Time to deliver',
      value: formatDuration(now.delivery_seconds),
      plain: 'typical, from confirmed to delivered',
    },
  ]
})

const dayName = (day, by, options) =>
  new Date(`${by === 'month' ? `${day}-01` : day}T12:00:00`)
    .toLocaleDateString(undefined, options)

const revenue = computed(() => {
  const { by, rows } = groupDays(stats.value.by_day)

  return {
    title: `Revenue per ${by}`,
    points: rows.map(row => ({
      label: dayName(
        row.day,
        by,
        by === 'month'
          ? { month: 'long', year: 'numeric' }
          : { weekday: 'short', day: 'numeric', month: 'long' }
      ),
      short: dayName(
        row.day,
        by,
        by === 'month' ? { month: 'short' } : { day: 'numeric', month: 'short' }
      ),
      value: row.revenue_cents,
      detail: orders(row.orders),
    })),
  }
})

const hours = computed(() =>
  stats.value.by_hour.map((value, hour) => {
    const pad = number => String(number).padStart(2, '0')
    return { label: `${pad(hour)}:00 – ${pad(hour)}:59`, short: pad(hour), value }
  })
)

/* 1 January 2024 was a Monday. */
const weekdays = computed(() =>
  stats.value.by_weekday.map((value, index) => {
    const day = new Date(2024, 0, 1 + index)
    return {
      label: day.toLocaleDateString(undefined, { weekday: 'long' }),
      short: day.toLocaleDateString(undefined, { weekday: 'short' }),
      value,
    }
  })
)

const dishes = computed(() =>
  stats.value.top_dishes.map((dish, index) => ({
    key: index,
    label: dish.name,
    detail: [props.menuId ? null : dish.menu_name, money(dish.revenue_cents)]
      .filter(Boolean)
      .join(' · '),
    value: dish.quantity,
  }))
)

const types = computed(() =>
  stats.value.by_type.map(row => ({
    key: row.type,
    label: ORDER_TYPES.find(type => type.value === row.type)?.label || row.type,
    detail: money(row.revenue_cents),
    value: row.orders,
  }))
)

const places = computed(() =>
  stats.value.by_menu.slice(0, 10).map(row => ({
    key: row.menu_id,
    label: row.menu_name,
    detail: orders(row.orders),
    value: row.total_cents,
  }))
)

/* Everything the charts show, as tables. */
const tables = computed(() => [
  {
    title: revenue.value.title,
    head: ['Period', 'Orders', 'Revenue'],
    rows: revenue.value.points.map(p => [p.label, p.detail, money(p.value)]),
  },
  {
    title: 'Orders by time of day',
    head: ['Time', 'Orders'],
    rows: hours.value.map(p => [p.label, count(p.value)]),
  },
  {
    title: 'Orders by weekday',
    head: ['Day', 'Orders'],
    rows: weekdays.value.map(p => [p.label, count(p.value)]),
  },
  {
    title: 'Most ordered dishes',
    head: ['Dish', 'Menu', 'Sold', 'Revenue'],
    rows: stats.value.top_dishes.map(d => [
      d.name,
      d.menu_name,
      count(d.quantity),
      money(d.revenue_cents),
    ]),
  },
  {
    title: 'Orders by type',
    head: ['Type', 'Revenue', 'Orders'],
    rows: types.value.map(t => [t.label, t.detail, count(t.value)]),
  },
  {
    title: 'Revenue by menu',
    head: ['Menu', 'Orders', 'Revenue'],
    rows: stats.value.by_menu.map(m => [
      m.menu_name,
      count(m.orders),
      money(m.total_cents),
    ]),
  },
])
</script>

<template>
  <section class="statistics">
    <form class="statistics-filters" @submit.prevent="showCustom">
      <div class="statistics-periods" role="group" aria-label="Period">
        <Button
          v-for="period in periods"
          :key="period.label"
          type="button"
          :label="period.label"
          size="small"
          :outlined="chosen !== period.label"
          :aria-pressed="chosen === period.label"
          @click="show(period)"
        />
      </div>
      <label>From <input v-model="from" type="date" required></label>
      <label>To <input v-model="to" type="date" required></label>
      <Button type="submit" label="Show" size="small" />
    </form>

    <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>
    <div v-if="loading && !stats" class="empty-panel">Loading...</div>

    <div v-if="stats" :class="{ 'is-loading': loading }" :aria-busy="loading">
      <dl class="statistics-tiles">
        <div v-for="tile in tiles" :key="tile.label">
          <dt>{{ tile.label }}</dt>
          <dd>{{ tile.value }}</dd>
          <dd v-if="tile.plain" class="tile-note">{{ tile.plain }}</dd>
          <dd v-else-if="tile.note" class="tile-note">
            <i
              v-if="tile.note !== 'no change'"
              :class="tile.note.startsWith('up') ? 'pi pi-arrow-up' : 'pi pi-arrow-down'"
              aria-hidden="true"
            />
            {{ tile.note }} on the period before
          </dd>
        </div>
      </dl>

      <div v-if="!stats.totals.orders" class="empty-panel">No orders in this period.</div>

      <template v-else>
        <Button
          class="statistics-toggle"
          :label="asTables ? 'Show charts' : 'Show as tables'"
          :icon="asTables ? 'pi pi-chart-bar' : 'pi pi-table'"
          text
          size="small"
          @click="asTables = !asTables"
        />

        <div v-if="asTables" class="statistics-grid">
          <div v-for="table in tables" :key="table.title" class="statistics-table">
            <h3>{{ table.title }}</h3>
            <table class="simple-table">
              <thead>
                <tr><th v-for="name in table.head" :key="name">{{ name }}</th></tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in table.rows" :key="index">
                  <td v-for="(cell, i) in row" :key="i">{{ cell }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-else class="statistics-grid">
          <ColumnChart
            v-if="revenue.points.length > 1"
            class="wide"
            :title="revenue.title"
            :points="revenue.points"
            :format="money"
            :format-tick="wholeMoney"
          />
          <ColumnChart title="Orders by time of day" :points="hours" :format="orders" :format-tick="count" whole />
          <ColumnChart title="Orders by weekday" :points="weekdays" :format="orders" :format-tick="count" whole />
          <RankedBars v-if="dishes.length" title="Most ordered dishes" :rows="dishes" :format="count" />
          <div class="statistics-stack">
            <RankedBars title="Orders by type" :rows="types" :format="count" />
            <RankedBars
              v-if="!menuId && places.length > 1"
              :title="stats.by_menu.length > places.length ? 'Revenue by menu, top 10' : 'Revenue by menu'"
              :rows="places"
              :format="money"
            />
          </div>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.statistics {
  color: #191919;
}

.statistics-filters,
.statistics-periods {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.statistics-filters {
  gap: 8px 12px;
  margin-bottom: 18px;
}

.statistics-filters input {
  padding: 6px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font: inherit;
}

.is-loading {
  opacity: 0.5;
}

.statistics-tiles {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
}

.statistics-tiles > div {
  padding: 12px 14px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
}

.statistics-tiles dt {
  font-size: 13px;
  color: #666;
}

.statistics-tiles dd {
  margin: 0;
  font-size: 1.45rem;
  font-weight: 600;
}

.statistics-tiles .tile-note {
  font-size: 12px;
  font-weight: 400;
  color: #666;
}

.tile-note i {
  font-size: 10px;
}

.statistics-toggle {
  margin: 12px 0 6px;
}

.statistics-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 32px 36px;
}

.statistics-grid .wide {
  grid-column: 1 / -1;
}

.statistics-stack {
  display: grid;
  gap: 28px;
  align-content: start;
}

.statistics-table {
  min-width: 0;
  max-height: 420px;
  overflow: auto;
}

.statistics-table h3 {
  margin: 0 0 6px;
  font-size: 1rem;
  font-weight: 600;
}

.statistics-table :is(th, td):not(:first-child) {
  font-variant-numeric: tabular-nums;
}

@media (max-width: 720px) {
  .statistics-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
