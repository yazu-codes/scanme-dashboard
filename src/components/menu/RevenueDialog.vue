<script setup>
import { ref, watch } from 'vue'

import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'

import MonthlyFees from './MonthlyFees.vue'
import { getRevenue } from '@/services/orderingApi'
import { formatCents, toDateInput } from '@/utils/orderUtils'

const props = defineProps({
  visible: Boolean,
  token: { type: String, default: null },
  menus: { type: Array, default: () => [] },
})

const emit = defineEmits(['update:visible'])

const tab = ref('revenue')
const from = ref('')
const to = ref('')
const report = ref(null)
const loading = ref(false)
const error = ref(null)
let run = 0

async function load() {
  const current = ++run
  loading.value = true
  error.value = null

  try {
    const result = await getRevenue(props.token, {
      from: from.value,
      to: to.value,
    })
    if (current !== run) return
    report.value = result
    from.value = result.from
    to.value = result.to
  } catch (err) {
    if (current !== run) return
    report.value = null
    error.value = err.message
  } finally {
    if (current === run) loading.value = false
  }
}

function show(start, end) {
  from.value = toDateInput(start)
  to.value = toDateInput(end)
  load()
}

const presets = [
  {
    label: 'Today',
    pick: now => [now, now],
  },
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
]

watch(
  () => props.visible,
  visible => {
    if (visible) load()
  }
)
</script>

<template>
  <Dialog
    :visible="visible"
    header="Revenue"
    modal
    class="menu-dialog wide"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="revenue-tabs" role="group" aria-label="What to show">
      <Button
        label="Revenue"
        size="small"
        :outlined="tab !== 'revenue'"
        :aria-pressed="tab === 'revenue'"
        @click="tab = 'revenue'"
      />
      <Button
        label="Monthly fees"
        size="small"
        :outlined="tab !== 'fees'"
        :aria-pressed="tab === 'fees'"
        @click="tab = 'fees'"
      />
    </div>

    <MonthlyFees v-if="tab === 'fees'" :token="token" :menus="menus" />

    <template v-else>
      <form class="revenue-toolbar" @submit.prevent="load">
        <Button
          v-for="preset in presets"
          :key="preset.label"
          type="button"
          :label="preset.label"
          size="small"
          outlined
          @click="show(...preset.pick(new Date()))"
        />
        <label>From <input v-model="from" type="date" required></label>
        <label>To <input v-model="to" type="date" required></label>
        <Button type="submit" label="Show" size="small" :loading="loading" />
      </form>

      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

      <template v-if="report">
        <p class="revenue-total">
          <strong>{{ formatCents(report.total_cents, report.currency) }}</strong>
          <span>
            from {{ report.orders }} confirmed
            {{ report.orders === 1 ? 'order' : 'orders' }}
          </span>
        </p>
        <p class="revenue-hint">
          The value of confirmed orders. Payment happens at the place, so this is
          not money that was collected online.
        </p>

        <div v-if="report.orders" class="revenue-tables">
          <table class="simple-table">
            <thead>
              <tr><th>Menu</th><th class="number">Orders</th><th class="number">Revenue</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in report.by_menu" :key="row.menu_id">
                <td>{{ row.menu_name }} <small>#{{ row.menu_id }}</small></td>
                <td class="number">{{ row.orders }}</td>
                <td class="number">{{ formatCents(row.total_cents, report.currency) }}</td>
              </tr>
            </tbody>
          </table>

          <table class="simple-table">
            <thead>
              <tr><th>Day</th><th class="number">Orders</th><th class="number">Revenue</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in report.by_day" :key="row.day">
                <td>{{ row.day }}</td>
                <td class="number">{{ row.orders }}</td>
                <td class="number">{{ formatCents(row.total_cents, report.currency) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <div v-else-if="loading" class="empty-panel">Loading...</div>
    </template>
  </Dialog>
</template>

<style scoped>
.revenue-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 16px;
}

.revenue-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}

.revenue-toolbar input {
  padding: 6px 8px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font: inherit;
}

.revenue-total {
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
}

.revenue-total strong {
  font-size: 2rem;
}

.revenue-hint {
  margin: 4px 0 18px;
  color: #6b7280;
  font-size: 0.875rem;
}

.revenue-tables {
  display: grid;
  gap: 24px;
}

.revenue-tables small {
  color: #6b7280;
}

.number {
  text-align: right !important;
  font-variant-numeric: tabular-nums;
}
</style>
