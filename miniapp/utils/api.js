const { cloud } = require('./cloud')
const { todayISO } = require('./format')
const { sanitize } = require('./labels')
const demo = require('./demo')

function fail(result, fallback) {
    const error = new Error((result && result.error && result.error.message) || fallback || '网络异常，请稍后重试')
    error.code = result && result.error && result.error.code
    throw error
}

// 会话失效的几种表现：HTTP 401、invalid_grant、invalid_token、session is invalid。
// 后端返回的 message 里会写 "the session is invalid, expired or issued for another client"。
function isSessionInvalid(error) {
    if (!error) return false
    const code = String(error.code || '')
    const text = [error.message, error.details, error.hint].filter(Boolean).join(' ').toLowerCase()
    return (
        code === '401' ||
        code === 'invalid_grant' ||
        code === 'invalid_token' ||
        text.indexOf('invalid_grant') >= 0 ||
        text.indexOf('invalid_token') >= 0 ||
        text.indexOf('session is invalid') >= 0 ||
        text.indexOf('40301') >= 0
    )
}

// 清掉本地那个已经失效的令牌，避免每次启动都拿它去换一次新的、再失败一次。
async function purgeInvalidSession() {
    try {
        await cloud.auth.signOut()
    } catch (error) {
        // 清理失败不影响后续，用户重新登录会覆盖
    }
}

async function getSession() {
    if (demo.isDemo()) return demo.getSession()

    try {
        const { data, error } = await cloud.auth.getSession()
        if (error) {
            if (isSessionInvalid(error)) await purgeInvalidSession()
            return null
        }
        return data || null
    } catch (error) {
        if (isSessionInvalid(error)) await purgeInvalidSession()
        return null
    }
}

async function signOut() {
    if (demo.isDemo()) return demo.signOut()

    try {
        await cloud.auth.signOut()
    } catch (error) {
        // 退出失败不阻塞界面
    }
}

async function getProfile() {
    if (demo.isDemo()) return demo.getProfile()

    const result = await cloud.database.from('profiles').select('*').maybeSingle()
    if (result.error) fail(result, '读取档案失败')
    return sanitize(result.data) || null
}

async function listServices() {
    if (demo.isDemo()) return demo.listServices()

    const result = await cloud.database.from('services').select('*').order('sort_order', { ascending: true })
    if (result.error) fail(result, '读取服务项目失败')
    return sanitize(result.data || [])
}

async function listDoctors() {
    if (demo.isDemo()) return demo.listDoctors()

    const result = await cloud.database.from('doctors').select('*').order('sort_order', { ascending: true })
    if (result.error) fail(result, '读取顾问信息失败')
    return sanitize(result.data || [])
}

async function listAppointments() {
    if (demo.isDemo()) return demo.listAppointments()

    const result = await cloud.database
        .from('appointments')
        .select('*')
        .order('visit_date', { ascending: false })
        .order('visit_time', { ascending: false })
    if (result.error) fail(result, '读取预约失败')
    return sanitize(result.data || [])
}

// 同一顾问同一时段只允许一条有效预约（数据库部分唯一索引）。
// SDK 抛回来的错误码可能是 23505，也可能被包成 HTTP 409，所以三种线索都认。
function isSlotConflict(error) {
    if (!error) return false
    const code = String(error.code || '')
    const text = [error.message, error.details, error.hint].filter(Boolean).join(' ').toLowerCase()
    return (
        code === '23505' ||
        code === '409' ||
        text.indexOf('23505') >= 0 ||
        text.indexOf('appointments_slot_unique') >= 0 ||
        text.indexOf('duplicate key') >= 0
    )
}

function slotTakenError() {
    const error = new Error('这个时段刚刚被约走了，请换一个时间')
    error.code = 'SLOT_TAKEN'
    return error
}

async function createAppointment(payload) {
    if (demo.isDemo()) return demo.createAppointment(payload)

    const result = await cloud.database.from('appointments').insert(payload).select()
    if (result.error) {
        if (isSlotConflict(result.error)) throw slotTakenError()
        fail(result, '提交预约失败')
    }
    return sanitize((result.data || [])[0]) || null
}

// 某顾问某天已被占用的时段（只返回时间字符串，不涉及其他顾客信息）
async function listBookedSlots(doctorId, dateISO) {
    if (demo.isDemo()) return demo.listBookedSlots(doctorId, dateISO)

    if (!doctorId || !dateISO) return []
    const result = await cloud.database.rpc('booked_slots', {
        p_doctor_id: Number(doctorId),
        p_visit_date: dateISO,
    })
    if (result.error) return []
    let data = result.data
    if (typeof data === 'string') {
        try {
            data = JSON.parse(data)
        } catch (error) {
            return []
        }
    }
    return Array.isArray(data) ? data.map((t) => String(t)) : []
}

async function cancelAppointment(id) {
    if (demo.isDemo()) return demo.cancelAppointment(id)

    const result = await cloud.database
        .from('appointments')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .select()
    if (result.error) fail(result, '取消预约失败')
    if (!result.data || result.data.length === 0) throw new Error('这条预约不存在或无权修改')
    return sanitize(result.data[0])
}

async function listVisits() {
    if (demo.isDemo()) return demo.listVisits()

    const result = await cloud.database.from('visits').select('*').order('visit_date', { ascending: false })
    if (result.error) fail(result, '读取到店记录失败')
    return sanitize(result.data || [])
}

async function listTasks() {
    if (demo.isDemo()) return demo.listTasks()

    const result = await cloud.database.from('tasks').select('*').order('due_date', { ascending: true })
    if (result.error) fail(result, '读取回访任务失败')
    return sanitize(result.data || [])
}

async function submitFeedback(id, feedback) {
    if (demo.isDemo()) return demo.submitFeedback(id, feedback)

    const result = await cloud.database
        .from('tasks')
        .update({ feedback: feedback, status: 'feedback', feedback_at: new Date().toISOString() })
        .eq('id', id)
        .select()
    if (result.error) fail(result, '提交反馈失败')
    if (!result.data || result.data.length === 0) throw new Error('任务不存在或无权修改')
    return sanitize(result.data[0])
}

async function saveProfile(id, payload) {
    if (demo.isDemo()) return demo.saveProfile(id, payload)

    if (id) {
        const result = await cloud.database
            .from('profiles')
            .update(payload)
            .eq('id', id)
            .select()
        if (result.error) fail(result, '保存档案失败')
        if (!result.data || result.data.length === 0) throw new Error('档案不存在或无权修改')
        return sanitize(result.data[0])
    }
    const result = await cloud.database.from('profiles').insert(payload).select()
    if (result.error) fail(result, '创建档案失败')
    return sanitize((result.data || [])[0]) || null
}

function addDays(days) {
    const base = new Date()
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days)
    const pad = (n) => (n < 10 ? '0' + n : String(n))
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

// 排班用 ISO 星期（1=周一 … 7=周日）。示例预约要落在顾问真实排班日上。
function isoWeekdayOf(iso) {
    const parts = String(iso).split('-')
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
    const w = d.getDay()
    return w === 0 ? 7 : w
}

function offsetOnDuty(workDays, minOffset) {
    const days = Array.isArray(workDays) && workDays.length ? workDays.map((n) => Number(n)) : [1, 2, 3, 4, 5]
    for (let k = minOffset; k < minOffset + 14; k++) {
        if (days.indexOf(isoWeekdayOf(addDays(k))) >= 0) return k
    }
    return minOffset
}

async function seedDemo() {
    if (demo.isDemo()) return demo.seedDemo()

    const existing = await getProfile()
    if (existing) throw new Error('你的账号已经有档案了，示例不能重复载入')

    const services = await listServices()
    const doctors = await listDoctors()
    const crown = services.filter((s) => s.code === 'crown')[0] || services[0]
    const doctor = doctors.filter((d) => d.name === '林知远')[0] || doctors[0]
    if (!crown || !doctor) throw new Error('服务目录尚未就绪，请稍后重试')

    const lead = offsetOnDuty(doctor.work_days, 2)
    const slotList = Array.isArray(doctor.slots) ? doctor.slots : []
    const slot = slotList.indexOf('10:00') >= 0 ? '10:00' : slotList[0] || '10:00'

    const stages = [
        {
            position: 1,
            title: '首次到店与方案确认',
            target_date: addDays(-33),
            tooth: '46',
            guidance: '完成到店评估与方案沟通，确认服务内容。',
            status: 'done',
            completed_at: addDays(-33),
        },
        {
            position: 2,
            title: '牙齿修补（46 号位）',
            target_date: addDays(-19),
            tooth: '46',
            guidance: '按方案完成牙齿预备与修补，当天避免用该侧咀嚼。',
            status: 'done',
            completed_at: addDays(-19),
        },
        {
            position: 3,
            title: '冠部修复取模与试戴',
            target_date: addDays(lead),
            tooth: '46',
            guidance: '取模后约 7–10 天试戴，试戴时确认颜色与贴合效果。',
            status: 'planned',
            completed_at: null,
        },
        {
            position: 4,
            title: '冠粘接与回访',
            target_date: addDays(lead + 14),
            tooth: '46',
            guidance: '完成后 1 周回访使用情况，之后每 6 个月深度清洁。',
            status: 'planned',
            completed_at: null,
        },
    ]

    const profile = {
        owner_name: '张小满',
        name: '张小满',
        phone: '13800138000',
        patient_no: 'A-20260312',
        birth_date: '1992-06-18',
        sex: '女',
        allergies: '对青霉素类药品有不良反应',
        allergy_reviewed: true,
        plan_title: '右上第一后牙修补与冠部定制',
        plan_goal: '恢复日常使用功能，6 个月内完成冠部修复并建立定期护理习惯。',
        plan_status: 'active',
        stages: stages,
        balance_cents: 0,
    }
    const created = await saveProfile(null, profile)

    const visits = [
        {
            owner_name: profile.name,
            visit_date: addDays(-33),
            doctor_name: doctor.name,
            chief_complaint: '右上后牙不适一周，希望安排检查与修补。',
            diagnosis: '右上侧第一后牙，建议安排修补。',
            guidance: '当天避免用该侧咬东西，按预约时间完成后续步骤；如有不适请联系门店。',
            items: [
                { name: '到店评估', tooth: '46', quantity: 1, unit_cents: 32000, amount_cents: 32000 },
            ],
            total_cents: 32000,
            paid_cents: 32000,
        },
        {
            owner_name: profile.name,
            visit_date: addDays(-19),
            doctor_name: doctor.name,
            chief_complaint: '按约到店，已完成牙体预备。',
            diagnosis: '牙齿预备完成，可进入取模阶段。',
            guidance: '观察 1 周；若无不适，按预约时间取模制作冠部修复体。',
            items: [
                { name: '牙齿修补（后牙）', tooth: '46', quantity: 1, unit_cents: 98000, amount_cents: 98000 },
                { name: '牙体修补', tooth: '46', quantity: 1, unit_cents: 26800, amount_cents: 26800 },
            ],
            total_cents: 124800,
            paid_cents: 124800,
        },
    ]
    const visitResult = await cloud.database.from('visits').insert(visits).select()
    if (visitResult.error) fail(visitResult, '载入到店记录失败')

    const tasks = [
        {
            owner_name: profile.name,
            kind: 'recall',
            title: '冠部修复取模到店',
            due_date: addDays(lead),
            status: 'open',
            guidance: '已为你预约取模，请提前 10 分钟到店；如有不适请先电话告知。',
            doctor_name: doctor.name,
        },
        {
            owner_name: profile.name,
            kind: 'followup',
            title: '牙齿修补后 2 周回访',
            due_date: addDays(-1),
            status: 'open',
            guidance: '本次服务体验如何？如有任何建议或不适，欢迎直接回复。',
            doctor_name: doctor.name,
        },
        {
            owner_name: profile.name,
            kind: 'followup',
            title: '首次到店后回访',
            due_date: addDays(-40),
            status: 'done',
            guidance: '确认已了解服务后的注意事项。',
            doctor_name: doctor.name,
        },
    ]
    const taskResult = await cloud.database.from('tasks').insert(tasks).select()
    if (taskResult.error) fail(taskResult, '载入回访任务失败')

    const appointment = {
        owner_name: profile.name,
        patient_name: profile.name,
        phone: profile.phone,
        doctor_id: doctor.id,
        doctor_name: doctor.name,
        service_id: crown.id,
        service_name: crown.name,
        visit_date: addDays(lead),
        visit_time: slot,
        status: 'confirmed',
        note: '冠部修复取模，提前到店',
    }
    const appointmentResult = await cloud.database.from('appointments').insert(appointment).select()
    if (appointmentResult.error) fail(appointmentResult, '载入预约失败')

    return created
}

// ---------- 门店工作台（员工） ----------

async function getStaff() {
    if (demo.isDemo()) return demo.getStaff()

    const result = await cloud.database.from('staff').select('*').maybeSingle()
    if (result.error) return null
    return sanitize(result.data) || null
}

async function claimStaff(code, name) {
    if (demo.isDemo()) return demo.claimStaff(code, name)

    const result = await cloud.database.rpc('claim_staff', { p_code: code, p_name: name || '' })
    if (result.error) {
        const message = (result.error && result.error.message) || ''
        if (message.indexOf('INVALID_CODE') >= 0) {
            const error = new Error('邀请码不对，请向门店确认')
            error.code = 'INVALID_CODE'
            throw error
        }
        if (message.indexOf('NOT_SIGNED_IN') >= 0) {
            const error = new Error('请先登录再加入工作台')
            error.code = 'NOT_SIGNED_IN'
            throw error
        }
        fail(result, '加入工作台失败')
    }
    return sanitize(result.data) || null
}

async function listStaffAppointments(fromDate) {
    if (demo.isDemo()) return demo.listStaffAppointments(fromDate)

    const result = await cloud.database
        .from('appointments')
        .select('*')
        .gte('visit_date', fromDate)
        .order('visit_date', { ascending: true })
        .order('visit_time', { ascending: true })
    if (result.error) fail(result, '读取预约失败')
    return sanitize(result.data || [])
}

async function staffSetAppointmentStatus(id, status) {
    if (demo.isDemo()) return demo.staffSetAppointmentStatus(id, status)

    const result = await cloud.database.from('appointments').update({ status: status }).eq('id', id).select()
    if (result.error) fail(result, '更新预约状态失败')
    if (!result.data || result.data.length === 0) throw new Error('这条预约不存在或无权修改')
    return sanitize(result.data[0])
}

async function getPatientByOwner(ownerId) {
    if (demo.isDemo()) return demo.getPatientByOwner(ownerId)

    const result = await cloud.database.from('profiles').select('*').eq('owner_id', ownerId).maybeSingle()
    if (result.error) fail(result, '读取顾客档案失败')
    return sanitize(result.data) || null
}

async function listPatientVisits(ownerId) {
    if (demo.isDemo()) return demo.listPatientVisits(ownerId)

    const result = await cloud.database
        .from('visits')
        .select('*')
        .eq('owner_id', ownerId)
        .order('visit_date', { ascending: false })
    if (result.error) fail(result, '读取到店记录失败')
    return sanitize(result.data || [])
}

async function listPatientTasks(ownerId) {
    if (demo.isDemo()) return demo.listPatientTasks(ownerId)

    const result = await cloud.database
        .from('tasks')
        .select('*')
        .eq('owner_id', ownerId)
        .order('due_date', { ascending: true })
    if (result.error) fail(result, '读取回访任务失败')
    return sanitize(result.data || [])
}

async function staffSaveStages(profileId, stages) {
    if (demo.isDemo()) return demo.staffSaveStages(profileId, stages)

    const result = await cloud.database.from('profiles').update({ stages: stages }).eq('id', profileId).select()
    if (result.error) fail(result, '更新服务进度失败')
    if (!result.data || result.data.length === 0) throw new Error('档案不存在或无权修改')
    return sanitize(result.data[0])
}

async function staffCreateTask(payload) {
    if (demo.isDemo()) return demo.staffCreateTask(payload)

    const result = await cloud.database.from('tasks').insert(payload).select()
    if (result.error) fail(result, '创建回访任务失败')
    return sanitize((result.data || [])[0]) || null
}

module.exports = {
    getSession,
    signOut,
    getProfile,
    saveProfile,
    listServices,
    listDoctors,
    listAppointments,
    createAppointment,
    listBookedSlots,
    cancelAppointment,
    listVisits,
    listTasks,
    submitFeedback,
    seedDemo,
    todayISO,
    getStaff,
    claimStaff,
    listStaffAppointments,
    staffSetAppointmentStatus,
    getPatientByOwner,
    listPatientVisits,
    listPatientTasks,
    staffSaveStages,
    staffCreateTask,
}
