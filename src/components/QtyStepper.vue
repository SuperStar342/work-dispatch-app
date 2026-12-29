<template>
  <view class="step">
    <view class="btn" @click="change(-1)">−</view>
    <WholeQuantityField class="val" :model-value="modelValue" :max="max" @update:model-value="emit('update:modelValue', $event)" />
    <view class="btn plus" @click="change(1)">+</view>
  </view>
</template>

<script setup lang="ts">
import { wholeQuantityLimit } from '@/utils/quantity'
import WholeQuantityField from './WholeQuantityField.vue'

const props = defineProps<{ modelValue: number; max: number }>()
const emit = defineEmits(['update:modelValue'])
const change = (d: number) => emit('update:modelValue', Math.min(wholeQuantityLimit(props.max), Math.max(0, props.modelValue + d)))
</script>

<style lang="scss" scoped>
.step {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.btn {
  width: 56rpx;
  height: 56rpx;
  border-radius: 12rpx;
  background: #f3f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36rpx;
  color: #6b7280;
}
.plus {
  color: var(--color-primary);
  background: var(--color-primary-soft);
}
.val {
  width: 120rpx;
  text-align: center;
  font-size: 32rpx;
  font-weight: 700;
}
</style>
