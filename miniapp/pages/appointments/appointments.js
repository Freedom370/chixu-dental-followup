const api = require('../../utils/api')
const fmt = require('../../utils/format')

const STATUS = {
    pending: { text: '待确认', cls: 'tag-amber' },
    confirmed: { text: '已确认', cls: 'tag-green' },
    completed: { text: '已完成', cls: 'tag-grey' },
    cancelled: { text: '已取消', cls: 'tag-grey' },
}

Page({
    data: {
        loading: true,
        tab: 'upcoming',
        upcoming: [],
        history: [],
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
            const list = await api.listAppointments()
            const today = fmt.todayISO()
            const upcoming = []
            const history = []
            list.forEach((a) => {
                const meta = STATUS[a.status] || { text: a.status, cls: 'tag-grey' }
                const item = {
                    id: a.id,
                    date_text: fmt.monthDay(a.visit_date),
                    week: fmt.weekday(a.visit_date),
                    time: a.visit_time,
                    doctor_name: a.doctor_name,
                    service_name: a.service_name,
                    note: a.note,
                    status: a.status,
                    status_text: meta.text,
                    status_cls: meta.cls,
                    sort_key: a.visit_date + ' ' + a.visit_time,
                    can_cancel: (a.status === 'pending' || a.status === 'confirmed') && a.visit_date >= today,
                }
                if (item.can_cancel) upcoming.push(item)
                else history.push(item)
            })
            upcoming.sort((a, b) => (a.sort_key > b.sort_key ? 1 : -1))
            this.setData({ loading: false, upcoming: upcoming, history: history })
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败' })
        }
    },

    switchTab(event) {
        this.setData({ tab: event.currentTarget.dataset.tab })
    },

    goBooking() {
        wx.switchTab({ url: '/pages/booking/booking' })
    },

    cancel(event) {
        const id = Number(event.currentTarget.dataset.id)
        wx.showModal({
            title: '取消这次预约？',
            content: '取消后时段会释放给其他顾客，需要重新预约。',
            confirmText: '确认取消',
            confirmColor: '#b24a44',
            success: async (res) => {
                if (!res.confirm) return
                try {
                    await api.cancelAppointment(id)
                    wx.showToast({ title: '已取消', icon: 'success' })
                    await this.load()
                } catch (error) {
                    wx.showModal({ title: '取消失败', content: error.message || '请稍后重试', showCancel: false })
                }
            },
        })
    },
})
