<template>
  <view class="page page--sub">
    <NavBar :title="t('batch.title')" />
    <view class="summary card">
      <text>{{ t('batch.selected', { n: selected.length }) }}</text>
      <text>{{ t('task.batchLimit') }}</text>
    </view>
    <view class="steps">
      <text v-if="!user.isOwnScope" :class="{ on: step === 1 }">{{ t('batch.pick') }}</text>
      <text :class="{ on: step === 2 }">{{ t('batch.selectTasks') }}</text>
      <text :class="{ on: step === 3 }">{{ t('batch.enterQty') }}</text>
    </view>

    <view v-if="step === 1" class="body">
      <text class="h">{{ t('batch.pick') }}</text>
      <view v-for="p in processes" :key="p.prcCode" class="card row" :class="{ on: process?.prcCode === p.prcCode }" @click="pickProcess(p)">
        <view>
          <text class="code">{{ p.prcCode }} {{ p.prcName }}</text>
          <text class="d">{{ t('batch.canReport', { n: p.count }) }}</text>
        </view>
        <text class="arrow">›</text>
      </view>
      <EmptyState v-if="!processes.length" :title="t('batch.none')" />
    </view>

    <view v-if="step === 2" class="body">
      <view class="bar">
        <text>{{ t('batch.choose', { a: selected.length, b: candidates.length }) }}</text>
        <text v-if="candidates.length" class="link" @click="toggleAll">{{ t(allSelected ? 'batch.clear' : candidates.length > limit ? 'batch.first20' : 'batch.all') }}</text>
      </view>
      <EmptyState v-if="!ctx.loading && !candidates.length" :title="t('batch.none')" :desc="tx(ctx.error)" />
      <view v-for="row in candidates" :key="row.id" class="card row" @click="toggle(row.id)">
        <view class="check" :class="{ on: selected.includes(row.id) }" />
        <view class="grow">
          <text class="code">{{ row.wtNo }}</text>
          <text class="d">{{ taskLabel(row) }}</text>
          <text class="d">{{ t('batch.pending', { n: fmtQty(row.pendingQty) }) }} · {{ row.empName }}</text>
        </view>
      </view>
    </view>

    <view v-if="step === 3" class="body">
      <text class="h">{{ t('batch.qty') }}</text>
      <view v-for="row in selectedTasks" :key="row.id" class="card qty-row">
        <view>
          <text class="code">{{ row.wtNo }}</text>
          <text class="d">{{ taskLabel(row) }}</text>
          <text class="d">{{ t('batch.pending', { n: fmtQty(row.pendingQty) }) }}</text>
        </view>
        <WholeQuantityField v-model="qtyMap[row.id]" class="q" :disabled="submitting" :max="row.pendingQty" />
      </view>
    </view>

    <view class="dock dual">
      <view v-if="step === 1 || (step === 2 && user.isOwnScope)" class="ghost-btn" @click="back">{{ t('common.cancel') }}</view>
      <view v-else class="ghost-btn" @click="previous">{{ t('batch.prev') }}</view>
      <view class="btn-primary" :class="{ 'is-disabled': submitting }" @click="next">
        {{ step < 3 ? t('batch.next') : submitting ? t('report.submitting') : t('report.submit') }}
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import NavBar from '@/components/NavBar.vue'
import EmptyState from '@/components/EmptyState.vue'
import WholeQuantityField from '@/components/WholeQuantityField.vue'
import { useUserStore } from '@/store/user'
import { useReportContext } from '@/store/reportContext'
import { submitDispatchReportBatch } from '@/api/mes/workReport'
import { fmtQty, matchesDispatchPeriod, nowText } from '@/utils/format'
import { back } from '@/utils/nav'
import { t, tx } from '@/i18n'
import { playReportSound, unlockReportSound } from '@/utils/sound'
import { BATCH_TASK_LIMIT, wholeQuantityLimit } from '@/utils/quantity'
import { isTimeWage } from '@/utils/wage'
import type { MyTask } from '@/types/mes'

const user = useUserStore()
const ctx = useReportContext()
const step = ref(!user.isOwnScope ? 1 : 2)
const period = ref('all')
const limit = BATCH_TASK_LIMIT
const process = ref<{ prcCode: string; prcName: string; count: number } | null>(null)
const selected = ref<string[]>([])
const qtyMap = reactive<Record<string, number>>({})
const submitting = ref(false)

const pending = computed(() => ctx.tasks.filter((task) =>
  task.pendingQty >= 1 && !isTimeWage(task.pWageType) && matchesDispatchPeriod(task.wtDate, period.value)
))
const processes = computed(() => {
  const map = new Map<string, { prcCode: string; prcName: string; count: number }>()
  pending.value.forEach((t) => {
    const cur = map.get(t.prcCode) || { prcCode: t.prcCode, prcName: t.prcName, count: 0 }
    cur.count += 1
    map.set(t.prcCode, cur)
  })
  return [...map.values()].sort((a, b) => b.count - a.count)
})
const candidates = computed(() => !user.isOwnScope ? pending.value.filter((t) => t.prcCode === process.value?.prcCode) : pending.value)
const selectedTasks = computed(() => candidates.value.filter((t) => selected.value.includes(t.id)))
const allSelected = computed(() => selected.value.length > 0 && selected.value.length === Math.min(candidates.value.length, limit))
const taskLabel = (task: MyTask) => [task.woNo, task.goodsName, task.prcName || task.prcCode].filter(Boolean).join(' · ')

const pickProcess = (p: any) => {
  process.value = p
  selected.value = candidates.value.slice(0, limit).map((t) => t.id)
  step.value = 2
}
const toggle = (id: string) => {
  if (selected.value.includes(id)) selected.value = selected.value.filter((x) => x !== id)
  else if (selected.value.length >= limit) uni.showToast({ title: t('batch.limit'), icon: 'none' })
  else selected.value = [...selected.value, id]
}
const toggleAll = () => {
  selected.value = allSelected.value ? [] : candidates.value.slice(0, limit).map((t) => t.id)
}
const previous = () => {
  if (!submitting.value) step.value -= 1
}

const next = async () => {
  if (submitting.value || ctx.loading) return
  if (step.value === 1) {
    if (!process.value) return uni.showToast({ title: t('batch.needProcess'), icon: 'none' })
    step.value = 2
    return
  }
  if (step.value === 2) {
    if (!selectedTasks.value.length) return uni.showToast({ title: t('batch.needOrder'), icon: 'none' })
    selectedTasks.value.forEach((t) => {
      if (qtyMap[t.id] == null) qtyMap[t.id] = wholeQuantityLimit(t.pendingQty)
    })
    step.value = 3
    return
  }
  const payloads = selectedTasks.value.map((t) => {
    const reportQty = Number(qtyMap[t.id] || 0)
    return {
      wtNo: t.wtNo,
      woNo: t.woNo,
      moNo: t.moNo,
      goodsId: t.goodsId,
      goodsName: t.goodsName,
      prcCode: t.prcCode,
      prcName: t.prcName,
      woBorSno: t.woBorSno,
      empNo: t.empNo,
      empName: t.empName,
      pendingQty: t.pendingQty,
      reportQty,
      passQty: reportQty,
      defectQty: 0,
      reworkQty: 0,
      reportTime: nowText(),
      reportMethod: '移动批量报工',
    }
  })
  if (payloads.length > limit) return uni.showToast({ title: t('batch.limit'), icon: 'none' })
  submitting.value = true
  unlockReportSound()
  try {
    const data = await submitDispatchReportBatch(payloads, { mine: user.isOwnScope })
    if (data.successCount > 0) ctx.invalidateTasks()
    ctx.setLastResult({
      reportNo: (data.reportNos || []).join('、'),
      batch: data,
      reportQty: data.failCount === 0 ? payloads.reduce((s, p) => s + p.reportQty, 0) : undefined,
      prcName: process.value?.prcName,
    })
    if (data.successCount > 0) playReportSound()
    uni.redirectTo({ url: '/pages/result/index' })
  } catch (e: any) {
    uni.showToast({ title: e?.message || t('batch.failed'), icon: 'none' })
  } finally {
    submitting.value = false
  }
}

onLoad((q) => {
  period.value = String(q?.date || 'all')
  if (user.token) ctx.load({ empNo: user.empNo, isLeader: user.isLeader && !user.isOwnScope, pageSize: 20 })
})
</script>

<style lang="scss" scoped>
.summary {
  margin: 12rpx 24rpx;
  padding: 20rpx 24rpx;
  display: flex;
  justify-content: space-between;
  color: var(--color-text-secondary);
}
.steps {
  display: flex;
  justify-content: space-between;
  padding: 8rpx 32rpx 16rpx;
  font-size: 22rpx;
  color: var(--color-text-muted);
}
.steps .on {
  color: var(--color-success);
  font-weight: 700;
}
.body {
  padding: 0 24rpx 40rpx;
}
.h,
.bar {
  display: flex;
  justify-content: space-between;
  margin: 8rpx 0 16rpx;
  font-weight: 700;
}
.link {
  color: var(--color-primary);
  font-weight: 500;
}
.row {
  padding: 28rpx;
  margin-bottom: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}
.row.on {
  box-shadow: 0 0 0 2rpx var(--color-primary) inset;
}
.code {
  display: block;
  font-weight: 700;
}
.d {
  display: block;
  margin-top: 6rpx;
  color: var(--color-text-muted);
  font-size: 24rpx;
}
.check {
  width: 36rpx;
  height: 36rpx;
  border-radius: 8rpx;
  border: 4rpx solid #d1d5db;
}
.check.on {
  background: var(--color-primary);
  border-color: var(--color-primary);
}
.grow {
  flex: 1;
}
.qty-row {
  padding: 24rpx;
  margin-bottom: 16rpx;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.q {
  width: 160rpx;
  text-align: right;
  font-size: 36rpx;
  font-weight: 800;
}
.dock.dual {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 16rpx;
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  background: #f4f7fb;
}
</style>
