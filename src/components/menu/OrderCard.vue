<script setup>
import { computed, ref } from 'vue'

import Button from 'primevue/button'
import InputText from 'primevue/inputtext'

import { orderDistance } from '@/utils/deliveryArea'
import {
  ORDER_STATUS_LABELS,
  formatCents,
  orderPlace,
  orderSteps,
} from '@/utils/orderUtils'

const props = defineProps({
  order: { type: Object, required: true },
  showMenu: Boolean,
  busy: Boolean,
  /* of the order's menu: { lat, lng, radius_km } */
  deliveryArea: { type: Object, default: null },
})

const emit = defineEmits(['decide', 'progress'])

const note = ref('')

const pending = computed(() => props.order.status === 'pending')

const steps = computed(() => orderSteps(props.order))

const accepted = computed(() => steps.value.includes(props.order.status))

const statusClass = computed(() => {
  if (pending.value) return 'warning'
  return accepted.value ? 'success' : 'danger'
})

/* The point the guest chose, which can be more exact than the address. */
const mapUrl = computed(() => {
  const { customer_lat: lat, customer_lng: lng } = props.order

  return typeof lat === 'number' && typeof lng === 'number'
    ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
    : null
})

const distance = computed(() => orderDistance(props.order, props.deliveryArea))

const time = computed(() =>
  new Date(props.order.created_at).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
)
</script>

<template>
  <article class="order-card">
    <header class="order-head">
      <div>
        <strong>{{ orderPlace(order) }}</strong>
        <small>
          #{{ order.id }} · {{ time }}
          <template v-if="showMenu"> · {{ order.menu_name }}</template>
        </small>
      </div>

      <span class="order-status" :class="statusClass">{{ ORDER_STATUS_LABELS[order.status] || order.status }}</span>
    </header>

    <ul class="order-items">
      <li v-for="item in order.items" :key="item.id">
        <span class="order-quantity">{{ item.quantity }} ×</span>
        <span class="order-dish">
          {{ item.name }}
          <em v-if="item.note">{{ item.note }}</em>
        </span>
        <span>{{ formatCents(item.unit_cents * item.quantity, order.currency) }}</span>
      </li>
      <li class="order-total">
        <span class="order-dish">Total</span>
        <span>{{ formatCents(order.total_cents, order.currency) }}</span>
      </li>
    </ul>

    <dl
      v-if="order.customer_name || order.customer_phone || order.customer_address || order.customer_note"
      class="order-customer"
    >
      <template v-if="order.customer_name">
        <dt>Name</dt>
        <dd>{{ order.customer_name }}</dd>
      </template>
      <template v-if="order.customer_phone">
        <dt>Phone</dt>
        <dd>
          <a :href="`tel:${order.customer_phone.replace(/[^+\d]/g, '')}`">{{ order.customer_phone }}</a>
        </dd>
      </template>
      <template v-if="order.customer_address">
        <dt>Address</dt>
        <dd>
          {{ order.customer_address }}
          <a v-if="mapUrl" :href="mapUrl" target="_blank" rel="noopener noreferrer" class="order-map">
            <i class="pi pi-map-marker" aria-hidden="true" />
            Open on the map
          </a>
          <small v-if="distance" class="order-distance" :class="{ outside: distance.outside }">
            {{ distance.km.toFixed(1) }} km away{{ distance.outside ? ', outside the delivery area' : '' }}
          </small>
        </dd>
      </template>
      <template v-if="order.customer_note">
        <dt>Note</dt>
        <dd>{{ order.customer_note }}</dd>
      </template>
    </dl>

    <p v-if="!pending && order.owner_note" class="order-reply">
      Your note: {{ order.owner_note }}
    </p>

    <div v-if="accepted" class="order-steps" role="group" aria-label="Order progress">
      <button
        v-for="step in steps"
        :key="step"
        type="button"
        :class="{ current: step === order.status }"
        :aria-pressed="step === order.status"
        :disabled="busy || step === order.status"
        @click="emit('progress', order, step)"
      >
        {{ ORDER_STATUS_LABELS[step] }}
      </button>
    </div>

    <form v-if="pending" class="order-actions" @submit.prevent>
      <InputText
        v-model="note"
        maxlength="500"
        placeholder="Note to the guest (optional)"
        aria-label="Note to the guest"
      />
      <Button
        type="button"
        label="Reject"
        icon="pi pi-times"
        severity="danger"
        outlined
        :disabled="busy"
        @click="emit('decide', order, 'reject', note)"
      />
      <Button
        type="button"
        label="Confirm"
        icon="pi pi-check"
        severity="success"
        :disabled="busy"
        @click="emit('decide', order, 'confirm', note)"
      />
    </form>
  </article>
</template>

<style scoped>
.order-distance {
  display: block;
  color: #6b7280;
}

.order-distance.outside {
  color: #b91c1c;
  font-weight: 600;
}

.order-card {
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-wrap: anywhere;
}

.order-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}

.order-head strong {
  display: block;
  font-size: 1.1rem;
}

.order-head small {
  color: #6b7280;
}

.order-status {
  flex: 0 0 auto;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}

.order-status.warning {
  background: #fef3c7;
  color: #92400e;
}

.order-status.success {
  background: #dcfce7;
  color: #166534;
}

.order-status.danger {
  background: #fee2e2;
  color: #991b1b;
}

.order-items {
  list-style: none;
  margin: 0;
  padding: 0;
}

.order-items li {
  display: flex;
  gap: 8px;
  padding: 5px 0;
  font-variant-numeric: tabular-nums;
}

.order-quantity {
  flex: 0 0 2.2rem;
  font-weight: 600;
}

.order-dish {
  flex: 1 1 auto;
  min-width: 0;
}

.order-dish em {
  display: block;
  font-size: 0.875rem;
  color: #92400e;
}

.order-items .order-total {
  border-top: 1px solid #e5e7eb;
  font-weight: 700;
}

.order-customer {
  margin: 0;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
  font-size: 0.925rem;
}

.order-customer dt {
  color: #6b7280;
}

.order-customer dd {
  margin: 0;
}

.order-map {
  display: block;
  margin-top: 2px;
  color: #1d4ed8;
}

.order-reply {
  margin: 0;
  color: #6b7280;
}

.order-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.order-steps button {
  flex: 1 1 auto;
  min-height: 42px;
  padding: 8px 12px;
  border: 1px solid #9ca3af;
  border-radius: 8px;
  background: #fff;
  color: #1f2937;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.order-steps button:disabled {
  cursor: default;
  opacity: 0.6;
}

.order-steps button.current {
  border-color: #166534;
  background: #166534;
  color: #fff;
  opacity: 1;
}

.order-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.order-actions :deep(.p-inputtext) {
  flex: 1 1 14rem;
  min-width: 0;
}

@media (max-width: 600px) {
  .order-actions :deep(.p-inputtext) {
    flex-basis: 100%;
  }

  .order-actions :deep(.p-button) {
    flex: 1 1 0;
  }
}
</style>
