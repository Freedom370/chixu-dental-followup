// 云客户端（全项目唯一实例）
//
// 优先加载随项目存放的 SDK 构建产物 utils/cloud-sdk.js，
// 这样即使开发者工具没有执行「构建 npm」，也能正常跑起来；
// 只有在本地文件缺失时才退回 npm 目录。

const { createDiagnosticWx } = require('./workbuddy-cloud-diagnostics')

const publicConfig = {
    endpoint: 'https://mp-api.app.workbuddy.host',
    publishableKey: 'wbpk_z1ormCk2G5HFL43ggA38jz_mKcL4STUMEs6Yh65vW6tOOepeL7QC60c',
    workBuddyOAuthClientId: 'cb_jq6QyEPkOkJXPcpz0JxS_wbapp_z1ormCk2G5HFL43ggA38jz',
}

function loadFactory() {
    try {
        const local = require('./cloud-sdk')
        if (local && local.createMiniProgramWorkBuddyCloud) return local.createMiniProgramWorkBuddyCloud
    } catch (error) {
        console.warn('[cloud] 本地 SDK 加载失败，尝试 npm 目录', error && error.message)
    }
    try {
        const npm = require('@tencent-ai/workbuddy-cloud-sdk/miniprogram')
        if (npm && npm.createMiniProgramWorkBuddyCloud) return npm.createMiniProgramWorkBuddyCloud
    } catch (error) {
        console.error('[cloud] npm 目录也加载失败', error && error.message)
    }
    return null
}

const createMiniProgramWorkBuddyCloud = loadFactory()

let cloud = null
let initError = ''

if (typeof createMiniProgramWorkBuddyCloud === 'function') {
    try {
        cloud = createMiniProgramWorkBuddyCloud({
            endpoint: publicConfig.endpoint,
            publishableKey: publicConfig.publishableKey,
            workBuddyOAuthClientId: publicConfig.workBuddyOAuthClientId,
            wx: createDiagnosticWx(wx),
        })
    } catch (error) {
        initError = (error && error.message) || String(error)
        console.error('[cloud] 初始化失败', initError)
    }
} else {
    initError = '未找到云端 SDK，请检查 utils/cloud-sdk.js 是否存在'
    console.error('[cloud] ' + initError)
}

// 统一出口：页面里 `cloud.auth` / `cloud.database` 的写法不变。
// 用取值器包一层，SDK 没加载成功时抛出可读的提示，而不是
// `Cannot read property 'auth' of null` 这种让人看不出原因的白屏。
function client() {
    if (!cloud) {
        const error = new Error(initError || '云端服务尚未就绪，请检查网络后重试')
        error.code = 'CLOUD_NOT_READY'
        throw error
    }
    return cloud
}

const safeCloud = {
    get auth() {
        return client().auth
    },
    get database() {
        return client().database
    },
    get functions() {
        return client().functions
    },
    get storage() {
        return client().storage
    },
}

module.exports = { cloud: safeCloud, publicConfig, initError, client }
