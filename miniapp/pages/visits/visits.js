const api = require('../../utils/api')
const fmt = require('../../utils/format')

Page({
    data: {
        loading: true,
        visits: [],
        total_text: '¥0.00',
        error: '',
    },

    async onShow() {
        const session = await api.getSession()
        if (!session) {
            wx.reLaunch({ url: '/pages/login/login' })
            return
        }
        this.setData({ loading: true, error: '' })
        try {
            const list = await api.listVisits()
            let sum = 0
            const visits = list.map((v) => {
                sum += Number(v.total_cents || 0)
                const items = (Array.isArray(v.items) ? v.items : []).map((it, index) => ({
                    id: index,
                    name: it.name,
                    tooth: it.tooth,
                    quantity: it.quantity,
                    amount_text: fmt.money(it.amount_cents),
                }))
                return {
                    id: v.id,
                    date_text: fmt.monthDay(v.visit_date),
                    week: fmt.weekday(v.visit_date),
                    doctor_name: v.doctor_name,
                    complaint: v.chief_complaint,
                    diagnosis: v.diagnosis,
                    guidance: v.guidance,
                    items: items,
                    item_count: items.length,
                    total_text: fmt.money(v.total_cents),
                    paid_text: fmt.money(v.paid_cents),
                    settled: Number(v.paid_cents || 0) >= Number(v.total_cents || 0),
                    open: false,
                }
            })
            this.setData({
                loading: false,
                visits: visits,
                total_text: fmt.money(sum),
            })
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败' })
        }
    },

    toggle(event) {
        const id = Number(event.currentTarget.dataset.id)
        const visits = this.data.visits.map((v) => {
            if (v.id !== id) return v
            return Object.assign({}, v, { open: !v.open })
        })
        this.setData({ visits: visits })
    },

    goBooking() {
        wx.switchTab({ url: '/pages/booking/booking' })
    },
})
