const api = require('../../utils/api')
const fmt = require('../../utils/format')

Page({
    data: {
        loading: true,
        saving: false,
        ownerId: '',
        name: '',
        profile: null,
        plan: { list: [], done: 0, total: 0, percent: 0 },
        visits: [],
        tasks: [],
        error: '',
    },

    onLoad(options) {
        this.setData({
            ownerId: options.owner || '',
            name: decodeURIComponent(options.name || ''),
        })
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
        if (!this.data.ownerId) {
            this.setData({ loading: false, error: '缺少顾客标识，请从工作台进入' })
            return
        }
        this.setData({ loading: true, error: '' })
        try {
            const results = await Promise.all([
                api.getPatientByOwner(this.data.ownerId),
                api.listPatientVisits(this.data.ownerId),
                api.listPatientTasks(this.data.ownerId),
            ])
            const profile = results[0]

            const visits = results[1].map((v) => ({
                id: v.id,
                date_text: fmt.monthDay(v.visit_date),
                week: fmt.weekday(v.visit_date),
                doctor: v.doctor_name,
                diagnosis: v.diagnosis || '',
                guidance: v.guidance || '',
                total_text: fmt.money(v.total_cents),
                paid_text: fmt.money(v.paid_cents),
                settled: Number(v.paid_cents || 0) >= Number(v.total_cents || 0),
                items: (Array.isArray(v.items) ? v.items : []).map((it, index) => ({
                    id: index,
                    name: it.name,
                    tooth: it.tooth,
                    quantity: it.quantity,
                    amount_text: fmt.money(it.amount_cents),
                })),
            }))

            const tasks = results[2].map((t) => ({
                id: t.id,
                kind_text: t.kind === 'recall' ? '到店提醒' : '服务回访',
                title: t.title,
                due_text: fmt.dueLabel(t.due_date),
                status: t.status,
                status_text: t.status === 'open' ? '待跟进' : t.status === 'feedback' ? '已反馈' : '已完成',
                guidance: t.guidance || '',
                feedback: t.feedback || '',
            }))

            this.setData({
                loading: false,
                profile: profile,
                plan: fmt.stageView(profile ? profile.stages : []),
                visits: visits,
                tasks: tasks,
                name: profile ? profile.name : this.data.name,
            })
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败' })
        }
    },

    async advance() {
        const profile = this.data.profile
        const current = this.data.plan.list.filter((s) => s.state === 'current')[0]
        if (!profile || !current || this.data.saving) return

        const res = await new Promise((resolve) => {
            wx.showModal({
                title: '完成这个阶段？',
                content: current.title + ' 将标记为已完成，进度自动推进到下一阶段。',
                confirmText: '完成',
                confirmColor: '#1f8a7a',
                success: resolve,
                fail: () => resolve({ confirm: false }),
            })
        })
        if (!res.confirm) return

        const stages = (Array.isArray(profile.stages) ? profile.stages : []).map((s) => {
            if (Number(s.position) !== Number(current.position)) return s
            return Object.assign({}, s, { status: 'done', completed_at: fmt.todayISO() })
        })

        this.setData({ saving: true })
        try {
            await api.staffSaveStages(profile.id, stages)
            wx.showToast({ title: '已推进', icon: 'success' })
            await this.load()
        } catch (error) {
            wx.showModal({ title: '操作失败', content: error.message || '请稍后重试', showCancel: false })
        } finally {
            this.setData({ saving: false })
        }
    },

    async addFollowup(event) {
        const days = Number(event.currentTarget.dataset.days)
        const profile = this.data.profile
        if (!profile || this.data.saving) return

        this.setData({ saving: true })
        try {
            await api.staffCreateTask({
                owner_id: this.data.ownerId,
                owner_name: profile.name,
                kind: days >= 7 ? 'recall' : 'followup',
                title: days >= 7 ? days + ' 天后到店提醒' : days + ' 天后服务回访',
                due_date: fmt.addDays(days),
                status: 'open',
                guidance:
                    days >= 7
                        ? '请按约定时间到店；如临时不便，请提前致电门店改期。'
                        : '请反馈本次服务后的使用感受；如有建议或不适，欢迎直接告知。',
                doctor_name: profile.doctor_name || '',
            })
            wx.showToast({ title: '已安排', icon: 'success' })
            await this.load()
        } catch (error) {
            wx.showModal({ title: '操作失败', content: error.message || '请稍后重试', showCancel: false })
        } finally {
            this.setData({ saving: false })
        }
    },

    callPatient() {
        const phone = this.data.profile && this.data.profile.phone
        if (!phone) {
            wx.showToast({ title: '顾客未留电话', icon: 'none' })
            return
        }
        wx.makePhoneCall({ phoneNumber: String(phone) })
    },

    goHome() {
        wx.switchTab({ url: '/pages/home/home' })
    },
})
