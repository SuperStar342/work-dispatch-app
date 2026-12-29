<template>
  <view class="progress">
    <view v-if="labeled" class="head">
      <text>{{ t('progress.label') }}</text>
      <text class="pct">{{ percent }}%</text>
    </view>
    <view class="bar">
      <view class="track">
        <view class="fill" :class="{ full: approved >= 100 }" :style="{ width: approved + '%' }" />
        <view v-if="pending > 0" class="pending-fill" :style="{ left: approved + '%', width: pending + '%' }" />
      </view>
      <text v-if="!labeled && !hidePercent" class="pct">{{ percent }}%</text>
    </view>
    <text v-if="pending > 0" class="pending-label">{{ t('progress.pending', { n: fmtQty(props.pending) }) }}</text>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { fmtQty, num } from '@/utils/format'

const props = defineProps<{
  done: number | string
  total: number | string
  labeled?: boolean
  hidePercent?: boolean
  pending?: number | string
}>()

const approved = computed(() => {
  const total = num(props.total)
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, (num(props.done) / total) * 100))
})
const percent = computed(() => Math.round(approved.value))
const pending = computed(() => {
  const remaining = Math.max(0, num(props.pending))
  const total = num(props.total)
  return total > 0 ? Math.min((remaining / total) * 100, 100 - approved.value) : 0
})
</script>

<style lang="scss" scoped>
.progress {
  margin-top: 16rpx;
}
.head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10rpx;
  font-size: 24rpx;
  color: var(--color-text-secondary);
}
.bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
}
.track {
  position: relative;
  flex: 1;
  height: 12rpx;
  border-radius: 999rpx;
  background: #dbe3ee;
  overflow: hidden;
}
.pending-fill {
  position: absolute;
  top: 0;
  height: 100%;
  box-sizing: border-box;
  border: 2rpx dashed var(--color-primary);
  border-radius: 999rpx;
  background: rgba(78, 136, 243, 0.12);
}
.fill {
  height: 100%;
  border-radius: 999rpx;
  background: var(--color-primary);
  min-width: 0;
}
.pending-label {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--color-text-secondary);
}
.fill.full {
  background: var(--color-success);
}
.pct {
  min-width: 64rpx;
  text-align: right;
  font-size: 22rpx;
  font-weight: 700;
  color: var(--color-text-secondary);
}
</style>
