const api = require('../../utils/api')
const demo = require('../../utils/demo')

Page({
    data: {
        checking: true,
    },

    async onShow() {
        const session = await api.getSession()
        if (session) {
            wx.reLaunch({ url: '/pages/home/home' })
            return
        }
        this.setData({ checking: false })
    },

    onSignedIn() {
        demo.setDemo(false)
        wx.reLaunch({ url: '/pages/home/home' })
    },

    goPrivacy() {
        wx.navigateTo({ url: '/pages/privacy/privacy' })
    },

    // 体验模式：不注册、不发验证码，直接用本机数据浏览全部页面（供审核与演示使用）
    enterDemo() {
        demo.setDemo(true)
        wx.reLaunch({ url: '/pages/home/home' })
    },
})
