<template>
  <view class="page home">
    <view class="status" :style="{ height: statusBar + 'px' }" />
    <view class="header">
      <view class="who">
        <view class="avatar">{{ (user.loginName || t('common.employee')).slice(0, 1) }}</view>
        <view>
          <text class="hi">{{ user.loginName }}</text>
          <text class="shift">{{ t('home.emp', { no: user.empNo || '--' }) }}{{ user.isLeader ? t('home.leader') : '' }}</text>
        </view>
      </view>
      <view class="bell" @click="go('/pages/message/index')">
        <svg class="bell-svg" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3.2a1 1 0 0 1 1 1V5a5.6 5.6 0 0 1 4.6 5.5V14l1.2 2.1a1 1 0 0 1-.9 1.5H6.1a1 1 0 0 1-.9-1.5L6.4 14v-3.5A5.6 5.6 0 0 1 11 5V4.2a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M9.6 18.6a2.4 2.4 0 0 0 4.8 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <view v-if="auditNotices.items.length" class="bell-dot" />
      </view>
    </view>

    <view v-if="showWage" class="hero card" @click="go('/pages/wage/index')">
      <text class="hero-label">{{ t('home.wageToday') }}</text>
      <view class="hero-num">
        <text class="yen">¥</text>
        <text class="big">{{ money(todayWage) }}</text>
      </view>
      <text v-if="deltaText" class="delta">{{ deltaText }}</text>
      <text v-else class="delta">{{ subline }}</text>
    </view>

    <view class="stats">
      <view class="stat card" @click="goTab('/pages/task/index?filter=todo&date=today')">
        <text class="sk">{{ t('home.statTodo') }}</text>
        <text class="sv warn">{{ todoCount }}</text>
      </view>
      <view class="stat card" @click="goTab('/pages/task/index?filter=run&date=today')">
        <text class="sk">{{ t('home.statRun') }}</text>
        <text class="sv run">{{ runCount }}</text>
      </view>
      <view class="stat card" @click="goTab('/pages/task/index?filter=done&date=today')">
        <text class="sk">{{ t('home.statDone') }}</text>
        <text class="sv ok">{{ doneCount }}</text>
      </view>
    </view>

    <view class="modes">
      <view class="mode mode--piece" @click="goTab('/pages/task/index?mode=piece')">
        <view class="mode-copy">
          <text class="mt">{{ t('home.piece') }}</text>
          <text class="ms">{{ t('home.pieceSub') }}</text>
        </view>
        <view class="mode-ico">
          <wd-icon name="chart-bar" size="22px" color="#ffffff" />
        </view>
      </view>
      <view class="mode mode--time" @click="goTab('/pages/task/index?mode=time')">
        <view class="mode-copy">
          <text class="mt">{{ t('home.time') }}</text>
          <text class="ms">{{ t('home.timeSub') }}</text>
        </view>
        <view class="mode-ico">
          <wd-icon name="clock" size="22px" color="#ffffff" />
        </view>
      </view>
    </view>

    <view class="sec">
      <view class="sec-heading">
        <text class="sec-title">{{ t('home.todayTasks') }}</text>
        <text class="more" @click="goTab('/pages/task/index?date=today')">{{ t('home.taskCount', { n: pendingToday.length }) }}</text>
      </view>
      <button class="btn-primary batch-button" @click="go('/pages/batch/index?date=today')">
        {{ t('batch.title') }}
      </button>
    </view>

    <view v-if="ctx.loading && !list.length" class="pad">{{ t('common.loading') }}</view>
    <EmptyState v-else-if="ctx.error" :title="t('home.loadFail')" :desc="tx(ctx.error)" />
    <EmptyState v-else-if="!list.length" :title="t('home.empty')" :desc="t('home.emptyDesc')" />
    <TaskCard v-for="task in list" :key="task.id" :task="task" @click="openTask(task)" />

    <AppTabBar current="/pages/home/index" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { t, tx } from '@/i18n'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { useUserStore } from '@/store/user'
import { useReportContext } from '@/store/reportContext'
import { getReportRecords, getTimeRecords } from '@/api/mes/workReport'
import { fmtQty, matchesDispatchPeriod, todayPrefix } from '@/utils/format'
import { go, goTab } from '@/utils/nav'
import { getToken } from '@/utils/auth'
import AppTabBar from '@/components/AppTabBar.vue'
import EmptyState from '@/components/EmptyState.vue'
import TaskCard from '@/components/TaskCard.vue'
import type { MyTask, WorkReportRecord } from '@/types/mes'
import { isCountableWage, isTimeWage, lineWage, listTimeReports, mapServerTimeReports, money, showWage } from '@/utils/wage'
import { auditNotices, refreshAuditNotices } from '@/utils/auditNotice'

const statusBar = uni.getSystemInfoSync().statusBarHeight || 20
const user = useUserStore()
const ctx = useReportContext()
const todayQty = ref(0)
const records = ref<WorkReportRecord[]>([])

const currentDay = ref(new Date())
const todayTasks = computed(() => ctx.tasks.filter((task) => matchesDispatchPeriod(task.wtDate, 'today', currentDay.value)))
const pendingToday = computed(() => todayTasks.value.filter((task) => task.pendingQty > 0 || Number(task.pendingAuditQty) > 0))
const list = computed(() => pendingToday.value.slice(0, 8))
const todoCount = computed(() => todayTasks.value.filter((task) => task.status === '待开始').length)
const runCount = computed(() => todayTasks.value.filter((task) => task.status === '生产中').length)
const doneCount = computed(() => todayTasks.value.filter((task) => task.status === '已完成').length)

const timeRecords = ref<any[]>([])

const dayWage = (day: string) => {
  const server = records.value
    .filter((row) => String(row.reportTime || '').startsWith(day))
    .filter(isCountableWage)
    .reduce((sum, row) => sum + lineWage(row), 0)
  const time = timeRecords.value
    .filter((row) => String(row.reportTime || '').startsWith(day))
    .filter(isCountableWage)
    .reduce((sum, row) => sum + lineWage(row), 0)
  // 本地仅保留服务端没有的草稿，避免重复计算
  const serverNos = new Set(timeRecords.value.map((r) => String(r.reportNo)))
  const local = listTimeReports()
    .filter((row) => !serverNos.has(String(row.reportNo)))
    .filter((row) => String(row.reportTime || '').startsWith(day))
    .filter(isCountableWage)
    .reduce((sum, row) => sum + lineWage(row), 0)
  return server + time + local
}

const localHours = computed(() => {
  void records.value
  const today = todayPrefix()
  const serverNos = new Set(timeRecords.value.map((r) => String(r.reportNo)))
  const fromServer = timeRecords.value
    .filter((row) => String(row.reportTime || '').startsWith(today))
    .filter(isCountableWage)
    .reduce((sum, row) => sum + Number(row.hours || row.reportQty || 0), 0)
  const fromLocal = listTimeReports()
    .filter((row) => !serverNos.has(String(row.reportNo)))
    .filter((row) => String(row.reportTime || '').startsWith(today))
    .filter(isCountableWage)
    .reduce((sum, row) => sum + Number(row.hours || row.reportQty || 0), 0)
  return fromServer + fromLocal
})
const subline = computed(() => {
  const piece = todayQty.value > 0 ? t('home.today', { n: fmtQty(todayQty.value) }) : ''
  const timed = localHours.value > 0 ? t('home.todayTime', { n: fmtQty(localHours.value) }) : ''
  return [piece, timed].filter(Boolean).join(' · ') || t('home.today', { n: 0 })
})
const todayWage = computed(() => dayWage(todayPrefix()))
const deltaText = computed(() => {
  const prevDate = new Date()
  prevDate.setDate(prevDate.getDate() - 1)
  const p = (n: number) => String(n).padStart(2, '0')
  const prev = `${prevDate.getFullYear()}-${p(prevDate.getMonth() + 1)}-${p(prevDate.getDate())}`
  const before = dayWage(prev)
  if (before <= 0) return ''
  const pct = Math.round(((todayWage.value - before) / before) * 100)
  const text = `${pct > 0 ? '+' : ''}${pct}%`
  return t('home.wageDelta', { n: text })
})

const load = async (force = false) => {
  currentDay.value = new Date()
  const scoped = user.isOwnScope
  let noticeRows: WorkReportRecord[] = []
  // 计时报工：服务端数据优先
  const timeTask = getTimeRecords({ limit: 200 })
    .then((raw) => {
      timeRecords.value = mapServerTimeReports(raw)
    })
    .catch(() => {
      timeRecords.value = []
    })
  const recordsTask = getReportRecords({ pageNo: 1, pageSize: 50 }, { mine: scoped })
    .then(async (rec) => {
      records.value = rec.data.list || []
      noticeRows = records.value
      const today = todayPrefix()
      todayQty.value = records.value.reduce((sum, row) => {
        const time = String(row.reportTime || '')
        const mineRow = scoped || !user.empNo || String(row.reporter || '').includes(user.empNo) || String(row.reporter || '').includes(user.displayName)
        return time.startsWith(today) && mineRow && isCountableWage(row) ? sum + Number(row.reportQty || 0) : sum
      }, 0)
    })
    .catch(() => {
      records.value = []
      todayQty.value = 0
    })
  await Promise.all([
    ctx.load({ force, pageSize: 10, empNo: user.empNo, isLeader: user.isLeader && !user.isOwnScope }),
    recordsTask,
    timeTask,
  ])
  refreshAuditNotices([...timeRecords.value, ...noticeRows])
}

const openTask = (task: MyTask) => {
  const mode = isTimeWage(task.pWageType) ? 'time' : 'piece'
  go(`/pages/report/index?id=${encodeURIComponent(task.id)}&mode=${mode}`)
}

onShow(() => {
  if (!getToken()) {
    uni.reLaunch({ url: '/pages/login/index' })
    return
  }
  load()
})
onPullDownRefresh(async () => {
  await load(true)
  uni.stopPullDownRefresh()
})
</script>

<style lang="scss" scoped>
.home {
  padding: 0 24rpx calc(var(--tabbar-height) + env(safe-area-inset-bottom) + 40rpx);
}
.header {
  padding: 12rpx 8rpx 20rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.bell {
  position: relative;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: #fff;
  color: #1f2937;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.bell-svg {
  width: 40rpx;
  height: 40rpx;
}
.bell-dot {
  position: absolute;
  top: 12rpx;
  right: 12rpx;
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: #ef4444;
  border: 2rpx solid #fff;
}
.who {
  display: flex;
  gap: 20rpx;
  align-items: center;
}
.avatar {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: linear-gradient(180deg, #7aa7f8, #4e88f3);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}
.hi {
  display: block;
  font-size: 36rpx;
  font-weight: 800;
}
.shift {
  display: block;
  margin-top: 6rpx;
  color: var(--color-text-muted);
  font-size: 24rpx;
}
.hero {
  padding: 32rpx;
  background: linear-gradient(135deg, #5b94f7 0%, #3d7af0 100%);
  color: #fff;
  box-shadow: 0 16rpx 40rpx rgba(61, 122, 240, 0.28);
}
.hero-label {
  font-size: 24rpx;
  opacity: 0.92;
}
.hero-num {
  display: flex;
  align-items: baseline;
  gap: 8rpx;
  margin-top: 12rpx;
}
.yen {
  font-size: 36rpx;
  font-weight: 700;
}
.big {
  font-size: 72rpx;
  font-weight: 800;
  line-height: 1;
}
.delta {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  opacity: 0.9;
}
.stats {
  margin-top: 20rpx;
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 16rpx;
}
.stat {
  padding: 22rpx 8rpx;
  text-align: center;
}
.sk {
  display: block;
  font-size: 22rpx;
  color: var(--color-text-muted);
}
.sv {
  display: block;
  margin-top: 8rpx;
  font-size: 44rpx;
  font-weight: 800;
}
.sv.warn {
  color: #f59e0b;
}
.sv.run {
  color: var(--color-primary);
}
.sv.ok {
  color: #16a34a;
}
.modes {
  margin-top: 20rpx;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
}
.mode {
  min-height: 140rpx;
  border-radius: 24rpx;
  padding: 28rpx 24rpx;
  color: #fff;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}
.mode-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8rpx;
}
.mode-ico {
  flex: none;
  width: 72rpx;
  height: 72rpx;
  border-radius: 20rpx;
  background: rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
}
.mode--piece {
  background: linear-gradient(135deg, #5b94f7, #3d7af0);
}
.mode--time {
  background: linear-gradient(135deg, #3dce86, #16a34a);
}
.mt {
  font-size: 34rpx;
  font-weight: 800;
}
.ms {
  font-size: 22rpx;
  opacity: 0.9;
}
.batch-button {
  flex: none;
  margin: 0;
  height: 80rpx;
  min-height: 40px;
  padding: 0 28rpx;
  font-size: 26rpx;
  white-space: nowrap;
}
.batch-button::after {
  border: 0;
}
.sec {
  margin: 20rpx 0 16rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.sec-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4rpx 12rpx;
}
.sec-title {
  font-size: 32rpx;
  font-weight: 800;
}
.more {
  font-size: 24rpx;
  color: var(--color-text-muted);
}
.pad {
  padding: 40rpx;
  text-align: center;
  color: var(--color-text-muted);
}
</style>
