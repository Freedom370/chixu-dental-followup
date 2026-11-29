App({
    globalData: {
        appName: '拾时记课程设计',
        clinicPhone: '021-6288-3600',
    },
    onLaunch() {
        // 云客户端在 utils/cloud.js 中初始化，登录状态由各页面 onShow 恢复。
        const cloudModule = require('./utils/cloud')
        if (cloudModule.initError) {
            console.error('[云服务未就绪] ' + cloudModule.initError)
        }
    },
    // 把运行时报错直接打到 Console，便于在开发者工具里定位白屏原因。
    onError(error) {
        console.error('[运行时错误]', error)
    },
    onUnhandledRejection(res) {
        console.error('[未处理的 Promise 异常]', res && res.reason)
    },
})
