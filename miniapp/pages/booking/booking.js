const api = require('../../utils/api')
const fmt = require('../../utils/format')

// 排班用 ISO 星期：1=周一 … 7=周日；Date.getDay() 的 0 表示周日，需换算。
function isoWeekday(iso) {
    const parts = String(iso).split('-')
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
    const w = d.getDay()
    return w === 0 ? 7 : w
}

// 按顾问排班生成未来 7 天，休诊日置灰且不可点。
function buildDates(doctor) {
    const raw = doctor && Array.isArray(doctor.work_days) ? doctor.work_days : []
    const workDays = raw.length ? raw.map((n) => Number(n)) : [1, 2, 3, 4, 5, 6, 7]
    return fmt.nextDays(8).slice(1).map((item) => {
        const enabled = workDays.indexOf(isoWeekday(item.iso)) >= 0
        return {
            iso: item.iso,
            day: item.day,
            month: item.month,
            week: item.week,
            isToday: item.isToday,
            enabled: enabled,
            week_text: item.isToday ? '今天' : item.week,
            month_text: enabled ? item.month + ' 月' : '休诊',
        }
    })
}

function firstOpen(dates) {
    const open = dates.filter((d) => d.enabled)[0]
    return open || dates[0] || null
}

Page({
    data: {
        loading: true,
        submitting: false,
        profile: null,
        services: [],
        doctors: [],
        dates: [],
        slots: [],
        selectedServiceId: 0,
        selectedDoctorId: 0,
        selectedDate: '',
        selectedTime: '',
        selectedService: null,
        selectedDoctor: null,
        note: '',
        error: '',
        slotLeft: 0,
    },

    async onShow() {
        if (this.data.services.length > 0) {
            const profile = await api.getProfile()
            this.setData({ profile: profile })
            return
        }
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
            const results = await Promise.all([api.getProfile(), api.listServices(), api.listDoctors()])
            const profile = results[0]
            const services = results[1].map((s) => ({
                id: s.id,
                name: s.name,
                category: s.category,
                unit: s.unit,
                minutes: s.minutes,
                price_text: fmt.money(s.price_cents),
                price_cents: s.price_cents,
            }))
            const doctors = results[2].map((d) => ({
                id: d.id,
                name: d.name,
                title: d.title,
                specialty: d.specialty,
                clinic: d.clinic,
                rating: d.rating,
                intro: d.intro,
                initial: (d.name || '医').slice(0, 1),
                slots: Array.isArray(d.slots) ? d.slots : [],
                work_days: Array.isArray(d.work_days) ? d.work_days : [],
            }))
            const firstService = services[0] || null
            const firstDoctor = doctors[0] || null
            const dates = buildDates(firstDoctor)
            const start = firstOpen(dates)
            this.setData({
                loading: false,
                profile: profile,
                services: services,
                doctors: doctors,
                dates: dates,
                selectedDate: start ? start.iso : '',
                selectedServiceId: firstService ? firstService.id : 0,
                selectedService: firstService,
                selectedDoctorId: firstDoctor ? firstDoctor.id : 0,
                selectedDoctor: firstDoctor,
                slots: firstDoctor ? firstDoctor.slots.map((t) => ({ time: t, taken: false })) : [],
                selectedTime: '',
            })
            this.refreshSlots()
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败' })
        }
    },

    // 拉取该顾问当天的已占用时段，把「已约满」的格子置灰，
    // 避免用户点进去才被数据库唯一索引挡回来。
    async refreshSlots() {
        const doctor = this.data.selectedDoctor
        const iso = this.data.selectedDate
        const seq = (this._slotSeq || 0) + 1
        this._slotSeq = seq
        if (!doctor || !iso) {
            this.setData({ slots: [], slotLeft: 0 })
            return
        }
        const base = Array.isArray(doctor.slots) ? doctor.slots : []
        let booked = []
        try {
            booked = await api.listBookedSlots(doctor.id, iso)
        } catch (error) {
            booked = []
        }
        if (this._slotSeq !== seq) return
        const slots = base.map((t) => ({ time: t, taken: booked.indexOf(t) >= 0 }))
        const left = slots.filter((s) => !s.taken).length
        const patch = { slots: slots, slotLeft: left }
        if (this.data.selectedTime && booked.indexOf(this.data.selectedTime) >= 0) patch.selectedTime = ''
        this.setData(patch)
    },

    pickService(event) {
        const id = Number(event.currentTarget.dataset.id)
        const service = this.data.services.filter((s) => s.id === id)[0] || null
        this.setData({ selectedServiceId: id, selectedService: service })
    },

    pickDoctor(event) {
        const id = Number(event.currentTarget.dataset.id)
        const doctor = this.data.doctors.filter((d) => d.id === id)[0] || null
        const dates = buildDates(doctor)
        const start = firstOpen(dates)
        this.setData({
            selectedDoctorId: id,
            selectedDoctor: doctor,
            dates: dates,
            selectedDate: start ? start.iso : '',
            slots: doctor ? doctor.slots.map((t) => ({ time: t, taken: false })) : [],
            selectedTime: '',
        })
        this.refreshSlots()
    },

    pickDate(event) {
        const iso = event.currentTarget.dataset.iso
        const target = this.data.dates.filter((d) => d.iso === iso)[0]
        if (!target || !target.enabled) {
            wx.showToast({ title: '这位顾问当天不排班', icon: 'none' })
            return
        }
        this.setData({ selectedDate: iso, selectedTime: '' })
        this.refreshSlots()
    },

    pickTime(event) {
        const time = event.currentTarget.dataset.time
        const slot = this.data.slots.filter((s) => s.time === time)[0]
        if (slot && slot.taken) {
            wx.showToast({ title: '这个时段已被约满', icon: 'none' })
            return
        }
        this.setData({ selectedTime: time })
    },

    onNoteInput(event) {
        this.setData({ note: event.detail.value })
    },

    async submit() {
        if (this.data.submitting) return
        const profile = this.data.profile
        if (!profile) {
            wx.showModal({
                title: '先建立档案',
                content: '预约需要姓名与联系电话，请先在「我的」里建立服务档案。',
                confirmText: '去建立',
                success: (res) => {
                    if (res.confirm) wx.switchTab({ url: '/pages/profile/profile' })
                },
            })
            return
        }
        if (!this.data.selectedDate) {
            wx.showToast({ title: '请选择日期', icon: 'none' })
            return
        }
        if (!this.data.selectedTime) {
            wx.showToast({ title: '请选择时段', icon: 'none' })
            return
        }
        const service = this.data.selectedService
        const doctor = this.data.selectedDoctor
        if (!service || !doctor) return

        const picked = this.data.slots.filter((s) => s.time === this.data.selectedTime)[0]
        if (picked && picked.taken) {
            this.setData({ selectedTime: '' })
            wx.showToast({ title: '这个时段已被约满，换一个', icon: 'none' })
            this.refreshSlots()
            return
        }

        this.setData({ submitting: true })
        try {
            await api.createAppointment({
                owner_name: profile.name,
                patient_name: profile.name,
                phone: profile.phone || '',
                doctor_id: doctor.id,
                doctor_name: doctor.name,
                service_id: service.id,
                service_name: service.name,
                visit_date: this.data.selectedDate,
                visit_time: this.data.selectedTime,
                status: 'pending',
                note: this.data.note || '',
            })
            wx.showModal({
                title: '预约已提交',
                content: '接待会在到店前确认时段与门店，确认后你可以在「我的预约」里看到。',
                showCancel: false,
                confirmText: '查看预约',
                success: () => {
                    wx.navigateTo({ url: '/pages/appointments/appointments' })
                },
            })
            this.setData({ note: '', selectedTime: '' })
            this.refreshSlots()
        } catch (error) {
            if (error.code === 'SLOT_TAKEN') {
                this.setData({ selectedTime: '' })
                this.refreshSlots()
                wx.showModal({ title: '时段已被预约', content: error.message, showCancel: false })
            } else {
                wx.showModal({ title: '提交失败', content: error.message || '请稍后重试', showCancel: false })
            }
        } finally {
            this.setData({ submitting: false })
        }
    },
})
