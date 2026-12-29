<script setup>
import { computed, ref, watch } from 'vue'

import DeliveryAreaForm from '@/components/menu/DeliveryAreaForm.vue'
import OrderHoursForm from '@/components/menu/OrderHoursForm.vue'

import { hasHours } from '@/utils/orderHours'
import { ORDER_TYPES, parseOrderTypes } from '@/utils/orderUtils'

const props = defineProps({
  orderTypes: { type: String, default: '' },
  /* async (types) => void, throws when it can't be saved */
  save: { type: Function, required: true },
  /* by type, see utils/orderHours */
  orderHours: { type: Object, default: null },
  /* async (hours) => void, throws when it can't be saved */
  saveHours: { type: Function, required: true },
  /* { lat, lng, radius_km } or null */
  deliveryArea: { type: Object, default: null },
  /* async (area | null) => void, throws when it can't be saved */
  saveArea: { type: Function, required: true },
})

const selected = ref([])
const saving = ref(false)
const error = ref(null)

watch(
  () => props.orderTypes,
  value => {
    selected.value = parseOrderTypes(value)
  },
  { immediate: true }
)

const typesWithHours = computed(() =>
  ORDER_TYPES.filter(type => parseOrderTypes(props.orderTypes).includes(type.value))
)

const otherHours = type =>
  ORDER_TYPES.filter(
    other => other.value !== type && hasHours(props.orderHours?.[other.value])
  ).map(other => ({
    label: other.label,
    hours: props.orderHours[other.value],
  }))

const toggle = (type, on) =>
  change(
    on
      ? [...selected.value, type]
      : selected.value.filter(value => value !== type)
  )

async function change(types) {
  selected.value = types
  saving.value = true
  error.value = null

  try {
    await props.save(types)
  } catch (err) {
    selected.value = parseOrderTypes(props.orderTypes)
    error.value = err.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="ordering-form">
    <p>
      Guests can order in these ways. Changes apply immediately. With nothing
      selected, the menu has no order button.
    </p>

    <label v-for="type in ORDER_TYPES" :key="type.value">
      <input
        type="checkbox"
        :checked="selected.includes(type.value)"
        :disabled="saving"
        @change="toggle(type.value, $event.target.checked)"
      >
      {{ type.label }}
    </label>

    <p v-if="error" class="ordering-error" role="alert">{{ error }}</p>

    <p v-if="typesWithHours.length">
      Orders are only accepted during these hours (Bulgarian time). The working
      schedule shown on the menu is separate.
    </p>

    <OrderHoursForm
      v-for="type in typesWithHours"
      :key="`hours-${type.value}`"
      :label="type.label"
      :hours="orderHours?.[type.value]"
      :copy-from="otherHours(type.value)"
      :save="week => saveHours({ ...orderHours, [type.value]: week })"
    />

    <DeliveryAreaForm
      v-if="parseOrderTypes(orderTypes).includes('delivery')"
      :area="deliveryArea"
      :save="saveArea"
    />
  </div>
</template>

<style scoped>
.ordering-form {
  padding: 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
}

.ordering-form > p {
  flex: 1 0 100%;
  margin: 0;
  color: #6b7280;
}

.ordering-form > label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.ordering-form > label input {
  width: 18px;
  height: 18px;
}

.ordering-form .ordering-error {
  color: #b91c1c;
}
</style>
