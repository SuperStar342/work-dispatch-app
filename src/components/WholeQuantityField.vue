<template>
  <!-- #ifdef H5 -->
  <component :is="nativeInput" type="text" inputmode="numeric" placeholder="0" :value="displayValue" :disabled="disabled" @input="onInput" />
  <!-- #endif -->
  <!-- #ifndef H5 -->
  <input type="number" placeholder="0" :value="displayValue" :disabled="disabled" @input="onInput" />
  <!-- #endif -->
</template>

<script setup lang="ts">
import { computed, defineComponent, h } from 'vue'
import { wholeQuantityInput } from '@/utils/quantity'

const props = defineProps<{ modelValue?: number; max?: number; disabled?: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: number): void }>()
const displayValue = computed(() => props.modelValue ? String(props.modelValue) : '')

// Use the native H5 event to restore the field even when its bound value is unchanged.
const nativeInput = defineComponent({ setup: () => () => h('input') })
const onInput = (event: any) => {
  const target = event.target
  const native = target && typeof target.value === 'string'
  const value = wholeQuantityInput(native ? target.value : event.detail.value, props.modelValue || 0, props.max)
  if (native && target.value !== value) target.value = value
  emit('update:modelValue', Number(value))
  return value
}
</script>
