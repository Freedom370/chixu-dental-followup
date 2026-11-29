const api = require('../../utils/api')
const fmt = require('../../utils/format')

Page({
    data: {
        loading: true,
        profile: null,
        plan: { list: [], done: 0, total: 0, percent: 0 },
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
            const profile = await api.getProfile()
            if (!profile) {
                wx.showModal({
                    title: '还没有服务档案',
                    content: '先建立档案，顾问为你制定计划后会在这里显示。',
                    showCancel: false,
                    success: () => wx.switchTab({ url: '/pages/profile/profile' }),
                })
                this.setData({ loading: false })
                return
            }
            this.setData({
                loading: false,
                profile: profile,
                plan: fmt.stageView(profile.stages),
            })
        } catch (error) {
            this.setData({ loading: false, error: error.message || '加载失败' })
        }
    },

    goBooking() {
        wx.switchTab({ url: '/pages/booking/booking' })
    },
})
