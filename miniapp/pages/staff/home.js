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
        acting: 0,
        staff: null,
        groups: [],
        stats: { total: 0, pending: 0 },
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
            const staff = await api.getStaff()
            if (!staff || staff.active === false) {
                this.setData({ loading: false, staff: null })
                this.deny()
                return
            }
            const list = await api.listStaffAppointments(fmt.todayISO())
            const groups = []
            const bucket = {}
            list.forEach((a) => {
                const meta = STATUS[a.status] || { text: a.status, cls: 'tag-grey' }
                if (!bucket[a.visit_date]) {
                    bucket[a.visit_date] = []
                    groups.push({
                        key: a.visit_date,
                        date_text: fmt.monthDay(a.visit_date),
                        week: fmt.weekday(a.visit_date),
                        items: bucket[a.visit_date],
                    })
                }
                bucket[a.visit_date].push({
                    id: a.id,
                    owner_id: a.owner_id,
                    patient: a.patient_name || a.owner_name || '顾客',
                    time: a.visit_time,
                    service: a.service_name,
                    doctor: a.doctor_name,
                    phone: a.phone || '',
                    note: a.note || '',
                    status: a.status,
                    status_text: meta.text,
                    status_cls: meta.cls,
                    can_confirm: a.status === 'pending',
                    can_finish: a.status === 'confirmed',
                    can_cancel: a.status === 'pending' || a.status === 'confirmed',
                })
            })
            groups.forEach((g) => {
                // 已取消的仍留在列表里便于追溯，但不计入「待到店」统计
                g.active = g.items.filter((i) => i.status !== 'cancelled').length
                g.count = g.active
                g.pending = g.items.filter((i) => i.status === 'pending').length
            })
            const activeList = list.filter((a) => a.status !== 'cancelled')
            this.setData({
                loading: false,
                staff: staff,
                groups: groups,
                stats: {
                    total: activeList.length,
                    pending: activeList.filter((a) => a.status === 'pending').length,
                    days: groups.filter((g) => g.active > 0).length,
                },
            })
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败' })
        }
    },

    deny() {
        wx.showModal({
            title: '没有工作台权限',
            content: '当前账号还不是门店员工。可以在「我的」页面输入员工邀请码加入工作台。',
            showCancel: false,
            success: () => wx.switchTab({ url: '/pages/home/home' }),
        })
    },

    async setStatus(event) {
        if (this.data.acting) return
        const id = Number(event.currentTarget.dataset.id)
        const status = event.currentTarget.dataset.status
        const copy = {
            confirmed: { title: '确认这次预约？', content: '确认后顾客在小程序里会看到「已确认」。', color: '#1f8a7a' },
            completed: { title: '标记为已完成？', content: '表示顾客已到店、本次服务结束。', color: '#1f8a7a' },
            cancelled: { title: '取消这次预约？', content: '取消后时段会释放给其他顾客。', color: '#b24a44' },
        }[status] || { title: '确认操作？', content: '', color: '#1f8a7a' }

        const res = await new Promise((resolve) => {
            wx.showModal({
                title: copy.title,
                content: copy.content,
                confirmText: '确定',
                confirmColor: copy.color,
                success: resolve,
                fail: () => resolve({ confirm: false }),
            })
        })
        if (!res.confirm) return

        this.setData({ acting: id })
        try {
            await api.staffSetAppointmentStatus(id, status)
            wx.showToast({ title: '已更新', icon: 'success' })
            await this.load()
        } catch (error) {
            wx.showModal({ title: '操作失败', content: error.message || '请稍后重试', showCancel: false })
        } finally {
            this.setData({ acting: 0 })
        }
    },

    goPatient(event) {
        const ownerId = event.currentTarget.dataset.owner
        const name = event.currentTarget.dataset.name || ''
        if (!ownerId) {
            wx.showToast({ title: '这条预约缺少顾客标识', icon: 'none' })
            return
        }
        wx.navigateTo({
            url: '/pages/staff/patient?owner=' + ownerId + '&name=' + encodeURIComponent(name),
        })
    },

    callPatient(event) {
        const phone = event.currentTarget.dataset.phone
        if (!phone) {
            wx.showToast({ title: '顾客未留电话', icon: 'none' })
            return
        }
        wx.makePhoneCall({ phoneNumber: String(phone) })
    },
})
