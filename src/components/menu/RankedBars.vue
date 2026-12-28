<script setup>
import { computed } from 'vue'

const props = defineProps({
  title: { type: String, required: true },
  /* { key, label, detail, value } sorted, biggest first */
  rows: { type: Array, required: true },
  format: { type: Function, required: true },
})

const max = computed(() => Math.max(1, ...props.rows.map(row => row.value)))
</script>

<template>
  <figure class="ranked-bars">
    <figcaption>{{ title }}</figcaption>
    <ol>
      <li v-for="row in rows" :key="row.key">
        <span class="ranked-name">
          {{ row.label }}
          <small v-if="row.detail">{{ row.detail }}</small>
        </span>
        <!-- The bar leaves room for its number. -->
        <span class="ranked-line">
          <i v-if="row.value > 0" :style="{ width: `calc((100% - 6rem) * ${row.value / max})` }" />
          <b>{{ format(row.value) }}</b>
        </span>
      </li>
    </ol>
  </figure>
</template>

<style scoped>
.ranked-bars {
  margin: 0;
  min-width: 0;
}

.ranked-bars figcaption {
  margin-bottom: 10px;
  font-weight: 600;
}

.ranked-bars ol {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 10px;
}

.ranked-name {
  display: block;
  font-size: 14px;
  overflow-wrap: anywhere;
}

.ranked-name small {
  color: #666;
}

.ranked-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ranked-line i {
  height: 12px;
  min-width: 2px;
  border-radius: 0 4px 4px 0;
  background: #257de0;
}

.ranked-line b {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
</style>
