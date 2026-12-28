<script setup>
import { computed, ref, watch } from 'vue'

import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Dropdown from 'primevue/dropdown'
import Message from 'primevue/message'

import OrderCard from './OrderCard.vue'
import { decideOrder, listOrders } from '@/services/orderingApi'

const PAGE = 30

const props = defineProps({
  visible: Boolean,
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

/* The longest waiting guest comes first. */
const waiting = computed(() =>
  props.pending.orders.value
    .filter(order => !menuId.value || order.menu_id === menuId.value)
    .slice()
    .reverse()
)

const shown = computed(() =>
  tab.value === 'pending' ? waiting.value : history.value
)

const error = computed(
  () =>
    actionError.value ||
    (tab.value === 'pending'
      ? props.pending.error.value
      : historyError.value)
)

const loading = computed(() =>
  tab.value === 'pending'
    ? !props.pending.loaded.value && !props.pending.error.value
    : historyLoading.value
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

async function decide(order, decision, note) {
  busyId.value = order.id
  actionError.value = null

  try {
    const updated = await decideOrder(props.token, order.id, decision, note)
    const index = history.value.findIndex(item => item.id === order.id)
    if (index !== -1) history.value[index] = updated
  } catch (err) {
    // For example when a colleague decided it a moment earlier.
    actionError.value = `Order #${order.id}: ${err.message}`
    if (tab.value === 'all') loadHistory()
  }

  await props.pending.refresh()
  busyId.value = null
}

watch(
  () => props.visible,
  visible => {
    if (!visible) return
    tab.value = 'pending'
    actionError.value = null
    props.pending.refresh()
  }
)

watch([tab, menuId], () => {
  actionError.value = null
  if (tab.value === 'all') loadHistory()
})
</script>

<template>
  <Dialog
    :visible="visible"
    header="Orders"
    modal
    class="menu-dialog wide orders-dialog"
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
          label="All orders"
          size="small"
          :outlined="tab !== 'all'"
          :aria-pressed="tab === 'all'"
          @click="tab = 'all'"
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

    <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

    <div class="orders-list">
      <OrderCard
        v-for="order in shown"
        :key="order.id"
        :order="order"
        :show-menu="menus.length > 1"
        :busy="busyId === order.id"
        @decide="decide"
      />
    </div>

    <div v-if="loading" class="empty-panel">Loading...</div>
    <div v-else-if="!shown.length && !error" class="empty-panel">
      {{ tab === 'pending' ? 'No orders are waiting.' : 'No orders yet.' }}
    </div>

    <Button
      v-if="tab === 'all' && hasMore && !loading"
      label="Show older orders"
      text
      class="w-full"
      @click="loadHistory({ more: true })"
    />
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
