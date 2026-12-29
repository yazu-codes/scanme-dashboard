<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'

import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Dropdown from 'primevue/dropdown'
import Message from 'primevue/message'

import OrderCard from './OrderCard.vue'
import OrderStatistics from './OrderStatistics.vue'
import {
  decideOrder,
  listOrders,
  setOrderStatus,
} from '@/services/orderingApi'
import { ACTIVE_STATUSES } from '@/utils/orderUtils'

const PAGE = 30
const ACTIVE_HOURS = 24
const ACTIVE_REFRESH_MS = 10_000

const props = defineProps({
  visible: Boolean,
  isAdmin: Boolean,
  menus: { type: Array, default: () => [] },
  token: { type: String, default: null },
  /* What usePendingOrders returns. */
  pending: { type: Object, required: true },
})

const emit = defineEmits(['update:visible'])

const tab = ref('pending')
const menuId = ref(null)
const busyId = ref(null)
const actionError = ref(null)

const history = ref([])
const historyLoading = ref(false)
const historyError = ref(null)
const hasMore = ref(false)
let historyRun = 0

const menuOptions = computed(() => [
  { value: null, label: 'All menus' },
  ...props.menus.map(menu => ({
    value: menu.id,
    label: menu.menu_owner?.menu_owner_name || `Menu #${menu.id}`,
  })),
])

/*
 * Accepted orders that aren't delivered yet, oldest first. Only recent ones:
 * a place that never marks orders as delivered shouldn't collect them here.
 */
const active = ref([])
const activeLoaded = ref(false)
const activeError = ref(null)
let activeRun = 0
let activeTimer = null

async function loadActive() {
  clearTimeout(activeTimer)
  const run = ++activeRun
  if (!props.visible || tab.value !== 'active') return

  let again = true
  try {
    const { orders } = await listOrders(props.token, {
      menuId: menuId.value,
      status: ACTIVE_STATUSES.join(','),
      limit: 200,
    })
    if (run !== activeRun) return
    const since = Date.now() - ACTIVE_HOURS * 3600 * 1000
    active.value = orders
      .filter(order => new Date(order.created_at).getTime() > since)
      .reverse()
    activeLoaded.value = true
    activeError.value = null
  } catch (err) {
    if (run !== activeRun) return
    activeError.value = err.message
    again = err.status !== 401
  }
  if (again) activeTimer = setTimeout(loadActive, ACTIVE_REFRESH_MS)
}

onBeforeUnmount(() => {
  activeRun += 1
  clearTimeout(activeTimer)
})

/* The longest waiting guest comes first. */
const waiting = computed(() =>
  props.pending.orders.value
    .filter(order => !menuId.value || order.menu_id === menuId.value)
    .slice()
    .reverse()
)

const shown = computed(
  () =>
    ({
      pending: waiting.value,
      active: active.value,
      all: history.value,
    })[tab.value]
)

const error = computed(
  () =>
    actionError.value ||
    {
      pending: props.pending.error.value,
      active: activeError.value,
      all: historyError.value,
    }[tab.value]
)

const loading = computed(
  () =>
    ({
      pending: !props.pending.loaded.value && !props.pending.error.value,
      active: !activeLoaded.value && !activeError.value,
      all: historyLoading.value,
    })[tab.value]
)

const emptyText = computed(
  () =>
    ({
      pending: 'No orders are waiting.',
      active: `No orders in progress from the last ${ACTIVE_HOURS} hours.`,
      all: 'No orders yet.',
    })[tab.value]
)

async function loadHistory({ more = false } = {}) {
  const run = ++historyRun
  historyLoading.value = true
  historyError.value = null
  if (!more) history.value = []

  try {
    const { orders } = await listOrders(props.token, {
      menuId: menuId.value,
      beforeId: more ? history.value.at(-1)?.id : undefined,
      limit: PAGE,
    })
    if (run !== historyRun) return
    history.value = [...history.value, ...orders]
    hasMore.value = orders.length === PAGE
  } catch (err) {
    if (run === historyRun) historyError.value = err.message
  } finally {
    if (run === historyRun) historyLoading.value = false
  }
}

const decide = (order, decision, note) =>
  change(order, () => decideOrder(props.token, order.id, decision, note))

const progress = (order, status) =>
  change(order, () => setOrderStatus(props.token, order.id, status))

async function change(order, send) {
  busyId.value = order.id
  actionError.value = null

  try {
    const updated = await send()
    const index = history.value.findIndex(item => item.id === order.id)
    if (index !== -1) history.value[index] = updated
  } catch (err) {
    // For example when a colleague decided it a moment earlier.
    actionError.value = `Order #${order.id}: ${err.message}`
    if (tab.value === 'all') loadHistory()
  }

  await Promise.all([props.pending.refresh(), loadActive()])
  busyId.value = null
}

watch(
  () => props.visible,
  visible => {
    if (!visible) {
      loadActive() // stops the refreshing
      return
    }
    tab.value = 'pending'
    actionError.value = null
    props.pending.refresh()
  }
)

watch([tab, menuId], () => {
  actionError.value = null
  activeLoaded.value = false
  loadActive()
  if (tab.value === 'all') loadHistory()
})
</script>

<template>
  <Dialog
    :visible="visible"
    header="Orders"
    modal
    :class="['menu-dialog orders-dialog', tab === 'statistics' ? 'huge' : 'wide']"
    @update:visible="emit('update:visible', $event)"
  >
    <div class="orders-toolbar">
      <div class="orders-tabs" role="group" aria-label="Which orders to show">
        <Button
          :label="`Waiting (${pending.count.value})`"
          size="small"
          :outlined="tab !== 'pending'"
          :aria-pressed="tab === 'pending'"
          @click="tab = 'pending'"
        />
        <Button
          label="In progress"
          size="small"
          :outlined="tab !== 'active'"
          :aria-pressed="tab === 'active'"
          @click="tab = 'active'"
        />
        <Button
          label="All orders"
          size="small"
          :outlined="tab !== 'all'"
          :aria-pressed="tab === 'all'"
          @click="tab = 'all'"
        />
        <Button
          v-if="isAdmin"
          label="Statistics"
          size="small"
          :outlined="tab !== 'statistics'"
          :aria-pressed="tab === 'statistics'"
          @click="tab = 'statistics'"
        />
      </div>

      <Dropdown
        v-if="menus.length > 1"
        v-model="menuId"
        :options="menuOptions"
        option-label="label"
        option-value="value"
        placeholder="All menus"
        aria-label="Menu"
      />

      <Button
        class="orders-sound"
        :icon="pending.soundOn.value ? 'pi pi-volume-up' : 'pi pi-volume-off'"
        :label="pending.soundOn.value ? 'Sound on' : 'Sound off'"
        :aria-pressed="pending.soundOn.value"
        text
        size="small"
        @click="pending.toggleSound"
      />
    </div>

    <OrderStatistics
      v-if="tab === 'statistics' && isAdmin"
      :token="token"
      :menu-id="menuId"
    />

    <template v-else>
      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

      <div class="orders-list">
        <OrderCard
          v-for="order in shown"
          :key="order.id"
          :order="order"
          :show-menu="menus.length > 1"
          :busy="busyId === order.id"
          :delivery-area="menus.find(menu => menu.id === order.menu_id)?.delivery_area"
          @decide="decide"
          @progress="progress"
        />
      </div>

      <div v-if="loading" class="empty-panel">Loading...</div>
      <div v-else-if="!shown.length && !error" class="empty-panel">
        {{ emptyText }}
      </div>

      <Button
        v-if="tab === 'all' && hasMore && !loading"
        label="Show older orders"
        text
        class="w-full"
        @click="loadHistory({ more: true })"
      />
    </template>
  </Dialog>
</template>

<style scoped>
.orders-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.orders-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.orders-sound {
  margin-left: auto;
}

.orders-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
