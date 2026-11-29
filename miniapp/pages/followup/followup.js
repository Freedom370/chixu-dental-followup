const api = require('../../utils/api')
const fmt = require('../../utils/format')

Page({
    data: {
        loading: true,
        tasks: [],
        visible: [],
        filter: 'open',
        counts: { open: 0, feedback: 0, done: 0 },
        activeId: 0,
        feedbackText: '',
        submitting: false,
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
            const list = await api.listTasks()
            const tasks = list.map((t) => ({
                id: t.id,
                kind: t.kind,
                kind_text: t.kind === 'recall' ? '到店提醒' : '服务回访',
                title: t.title,
                due_date: t.due_date,
                due_text: fmt.dueLabel(t.due_date),
                overdue: fmt.daysUntil(t.due_date) < 0,
                status: t.status,
                guidance: t.guidance,
                doctor_name: t.doctor_name,
                feedback: t.feedback,
            }))
            const counts = {
                open: tasks.filter((t) => t.status === 'open').length,
                feedback: tasks.filter((t) => t.status === 'feedback').length,
                done: tasks.filter((t) => t.status === 'done').length,
            }
            this.setData({ loading: false, tasks: tasks, counts: counts })
            this.applyFilter()
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败' })
        }
    },

    applyFilter() {
        const filter = this.data.filter
        let visible = this.data.tasks
        if (filter === 'open') visible = this.data.tasks.filter((t) => t.status === 'open')
        if (filter === 'feedback') visible = this.data.tasks.filter((t) => t.status === 'feedback')
        if (filter === 'done') visible = this.data.tasks.filter((t) => t.status === 'done')
        this.setData({ visible: visible })
    },

    switchFilter(event) {
        this.setData({ filter: event.currentTarget.dataset.filter, activeId: 0, feedbackText: '' })
        this.applyFilter()
    },

    startFeedback(event) {
        const id = Number(event.currentTarget.dataset.id)
        this.setData({ activeId: id, feedbackText: '' })
    },

    cancelFeedback() {
        this.setData({ activeId: 0, feedbackText: '' })
    },

    onFeedbackInput(event) {
        this.setData({ feedbackText: event.detail.value })
    },

    async submitFeedback() {
        if (this.data.submitting) return
        const text = (this.data.feedbackText || '').trim()
        if (text.length < 2) {
            wx.showToast({ title: '请简单描述你的情况', icon: 'none' })
            return
        }
        this.setData({ submitting: true })
        try {
            await api.submitFeedback(this.data.activeId, text)
            wx.showToast({ title: '已提交给顾问', icon: 'success' })
            this.setData({ activeId: 0, feedbackText: '' })
            await this.load()
        } catch (error) {
            wx.showModal({ title: '提交失败', content: error.message || '请稍后重试', showCancel: false })
        } finally {
            this.setData({ submitting: false })
        }
    },

    callClinic() {
        wx.makePhoneCall({ phoneNumber: '02162883600' })
    },

    goBooking() {
        wx.switchTab({ url: '/pages/booking/booking' })
    },
})
