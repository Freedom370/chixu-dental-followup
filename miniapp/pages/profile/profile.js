const api = require('../../utils/api')
const fmt = require('../../utils/format')
const demo = require('../../utils/demo')

const SEXES = ['女', '男', '未说明']

Page({
    data: {
        loading: true,
        saving: false,
        seeding: false,
        profile: null,
        editing: false,
        form: {
            name: '',
            phone: '',
            birth_date: '',
            sex: '未说明',
            allergies: '',
        },
        sexes: SEXES,
        sexIndex: 2,
        birthText: '请选择',
        initial: '',
        staff: null,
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
            const results = await Promise.all([api.getProfile(), api.getStaff()])
            const profile = results[0]
            const staff = results[1]
            if (!profile) {
                this.setData({
                    loading: false,
                    profile: null,
                    staff: staff,
                    editing: true,
                    form: { name: '', phone: '', birth_date: '', sex: '未说明', allergies: '' },
                    sexIndex: 2,
                    birthText: '请选择',
                })
                return
            }
            const idx = SEXES.indexOf(profile.sex)
            const sexIndex = idx >= 0 ? idx : 2
            this.setData({
                loading: false,
                profile: profile,
                staff: staff,
                editing: false,
                initial: (profile.name || '患').slice(0, 1),
                sexIndex: sexIndex,
                birthText: profile.birth_date || '请选择',
                form: {
                    name: profile.name || '',
                    phone: profile.phone || '',
                    birth_date: profile.birth_date || '',
                    sex: profile.sex || '未说明',
                    allergies: profile.allergies || '',
                },
            })
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败' })
        }
    },

    onInput(event) {
        const field = event.currentTarget.dataset.field
        const form = Object.assign({}, this.data.form)
        form[field] = event.detail.value
        this.setData({ form: form })
    },

    onSexChange(event) {
        const index = Number(event.detail.value)
        const form = Object.assign({}, this.data.form)
        form.sex = SEXES[index]
        this.setData({ sexIndex: index, form: form })
    },

    onBirthChange(event) {
        const form = Object.assign({}, this.data.form)
        form.birth_date = event.detail.value
        this.setData({ form: form, birthText: event.detail.value || '请选择' })
    },

    startEdit() {
        this.setData({ editing: true })
    },

    cancelEdit() {
        const profile = this.data.profile
        if (!profile) return
        const idx = SEXES.indexOf(profile.sex)
        const sexIndex = idx >= 0 ? idx : 2
        this.setData({
            editing: false,
            sexIndex: sexIndex,
            birthText: profile.birth_date || '请选择',
            form: {
                name: profile.name || '',
                phone: profile.phone || '',
                birth_date: profile.birth_date || '',
                sex: profile.sex || '未说明',
                allergies: profile.allergies || '',
            },
        })
    },

    async save() {
        if (this.data.saving) return
        const form = this.data.form
        const name = (form.name || '').trim()
        if (name.length < 2) {
            wx.showToast({ title: '请填写真实姓名', icon: 'none' })
            return
        }
        const phone = (form.phone || '').trim()
        if (phone && phone.length < 7) {
            wx.showToast({ title: '请填写正确的联系电话', icon: 'none' })
            return
        }
        this.setData({ saving: true })
        try {
            const payload = {
                owner_name: name,
                name: name,
                phone: phone,
                birth_date: form.birth_date || null,
                sex: form.sex || '未说明',
                allergies: (form.allergies || '').trim(),
            }
            const profile = this.data.profile
            await api.saveProfile(profile ? profile.id : null, payload)
            wx.showToast({ title: profile ? '已保存' : '档案已建立', icon: 'success' })
            await this.load()
        } catch (error) {
            wx.showModal({ title: '保存失败', content: error.message || '请稍后重试', showCancel: false })
        } finally {
            this.setData({ saving: false })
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
            wx.showModal({ title: '载入失败', content: error.message || '请稍后重试', showCancel: false })
        } finally {
            this.setData({ seeding: false })
        }
    },

    staffEntry() {
        if (this.data.staff) {
            wx.navigateTo({ url: '/pages/staff/home' })
            return
        }
        wx.showModal({
            title: '加入门店工作台',
            content: '',
            editable: true,
            placeholderText: '输入门店员工邀请码',
            confirmText: '加入',
            confirmColor: '#1f8a7a',
            success: async (res) => {
                if (!res.confirm) return
                const code = (res.content || '').trim()
                if (!code) {
                    wx.showToast({ title: '请输入邀请码', icon: 'none' })
                    return
                }
                wx.showLoading({ title: '校验中', mask: true })
                try {
                    await api.claimStaff(code, '')
                    wx.hideLoading()
                    wx.showToast({ title: '已加入工作台', icon: 'success' })
                    await this.load()
                    wx.navigateTo({ url: '/pages/staff/home' })
                } catch (error) {
                    wx.hideLoading()
                    wx.showModal({
                        title: '加入失败',
                        content: error.message || '邀请码无效，请向门店确认',
                        showCancel: false,
                    })
                }
            },
        })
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

    callClinic() {
        wx.makePhoneCall({ phoneNumber: '02162883600' })
    },

    goPrivacy() {
        wx.navigateTo({ url: '/pages/privacy/privacy' })
    },

    about() {
        wx.showModal({
            title: '关于拾时记课程设计',
            content: '拾时记课程设计 1.0\n静安门店 / 浦东门店\n预约、服务进度、到店记录与到店提醒由同一套云端数据支撑。',
            showCancel: false,
        })
    },

    logout() {
        wx.showModal({
            title: '退出登录？',
            content: demo.isDemo()
                ? '退出后回到登录页，体验记录会保留在本机。'
                : '退出后需要重新用邮箱验证码登录，数据不会丢失。',
            confirmText: '退出',
            confirmColor: '#b24a44',
            success: async (res) => {
                if (!res.confirm) return
                await api.signOut()
                wx.reLaunch({ url: '/pages/login/login' })
            },
        })
    },
})
