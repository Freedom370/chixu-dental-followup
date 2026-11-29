const api = require('../../utils/api')
const fmt = require('../../utils/format')

const STATUS_TEXT = {
    pending: '待确认',
    confirmed: '已确认',
    completed: '已完成',
    cancelled: '已取消',
}

Page({
    data: {
        loading: true,
        seeding: false,
        hasProfile: false,
        profile: null,
        initial: '',
        greeting: '你好',
        nextAppt: null,
        task: null,
        plan: { list: [], done: 0, total: 0, percent: 0 },
        currentStage: null,
        openTaskCount: 0,
        error: '',
    },

    async onShow() {
        await this.load()
    },

    async load() {
        const session = await api.getSession()
        if (!session) {
            wx.reLaunch({ url: '/pages/login/login' })
            return
        }
        this.setData({ loading: true, error: '' })
        try {
            const profile = await api.getProfile()
            if (!profile) {
                this.setData({ loading: false, hasProfile: false, profile: null })
                return
            }
            const results = await Promise.all([api.listAppointments(), api.listTasks()])
            const appointments = results[0]
            const tasks = results[1]
            const today = fmt.todayISO()

            const upcoming = appointments
                .filter((a) => (a.status === 'pending' || a.status === 'confirmed') && a.visit_date >= today)
                .sort((a, b) => (a.visit_date + a.visit_time > b.visit_date + b.visit_time ? 1 : -1))[0]

            const plan = fmt.stageView(profile.stages)
            const currentStage =
                plan.list.filter((s) => s.state === 'current')[0] ||
                plan.list.filter((s) => s.state === 'todo')[0] ||
                null

            const openTasks = tasks
                .filter((t) => t.status === 'open')
                .sort((a, b) => (a.due_date > b.due_date ? 1 : -1))

            const hour = new Date().getHours()
            const greeting = hour < 11 ? '早上好' : hour < 18 ? '下午好' : '晚上好'

            this.setData({
                loading: false,
                hasProfile: true,
                profile: profile,
                initial: (profile.name || '患').slice(0, 1),
                greeting: greeting,
                plan: plan,
                currentStage: currentStage,
                openTaskCount: openTasks.length,
                nextAppt: upcoming
                    ? {
                          id: upcoming.id,
                          date_text: fmt.monthDay(upcoming.visit_date),
                          week: fmt.weekday(upcoming.visit_date),
                          time: upcoming.visit_time,
                          doctor_name: upcoming.doctor_name,
                          service_name: upcoming.service_name,
                          status: upcoming.status,
                          status_text: STATUS_TEXT[upcoming.status] || upcoming.status,
                      }
                    : null,
                task: openTasks[0]
                    ? {
                          id: openTasks[0].id,
                          title: openTasks[0].title,
                          due_text: fmt.dueLabel(openTasks[0].due_date),
                          overdue: fmt.daysUntil(openTasks[0].due_date) < 0,
                          kind_text: openTasks[0].kind === 'recall' ? '到店提醒' : '服务回访',
                      }
                    : null,
            })
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败，请下拉重试' })
        }
    },

    async seedDemo() {
        if (this.data.seeding) return
        this.setData({ seeding: true })
        try {
            await api.seedDemo()
            wx.showToast({ title: '体验档案已建立', icon: 'success' })
            await this.load()
        } catch (error) {
            wx.showModal({
                title: '载入失败',
                content: error.message || '请稍后重试',
                showCancel: false,
            })
        } finally {
            this.setData({ seeding: false })
        }
    },

    goBooking() {
        wx.switchTab({ url: '/pages/booking/booking' })
    },

    goFollowup() {
        wx.switchTab({ url: '/pages/followup/followup' })
    },

    goProfile() {
        wx.switchTab({ url: '/pages/profile/profile' })
    },

    goPlan() {
        wx.navigateTo({ url: '/pages/plan/plan' })
    },

    goVisits() {
        wx.navigateTo({ url: '/pages/visits/visits' })
    },

    goAppointments() {
        wx.navigateTo({ url: '/pages/appointments/appointments' })
    },

    goSetup() {
        wx.switchTab({ url: '/pages/profile/profile' })
    },

    onPullDownRefresh() {
        this.load().then(() => wx.stopPullDownRefresh())
    },
})
