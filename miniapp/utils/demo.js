// 体验模式：不连接云端，用本地数据跑完整流程。
// 用途：审核员 / 老师无需注册即可看到全部功能；数据只存在本机 storage，不影响真实账号。
const KEY = 'demo_db_v2'
const FLAG = 'demo_mode'

function isDemo() {
    try {
        return wx.getStorageSync(FLAG) === true
    } catch (e) {
        return false
    }
}

function setDemo(on) {
    try {
        wx.setStorageSync(FLAG, on === true)
    } catch (e) {
        // 忽略
    }
}

function pad(n) {
    return n < 10 ? '0' + n : '' + n
}

function shift(days) {
    const d = new Date()
    d.setDate(d.getDate() + days)
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

// 让示例预约落在顾问的排班日上（ISO 1=周一 … 7=周日）
function isoWeekday(iso) {
    const parts = iso.split('-')
    const day = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay()
    return day === 0 ? 7 : day
}

function onDuty(workDays, minOffset) {
    const days = workDays && workDays.length ? workDays : [1, 2, 3, 4, 5]
    for (let k = minOffset; k < minOffset + 14; k++) {
        if (days.indexOf(isoWeekday(shift(k))) >= 0) return k
    }
    return minOffset
}

function services() {
    return [
        { id: 1, code: 'base', name: '基础检查', category: '基础护理', price_cents: 12000, price_text: '¥120', unit: '次', minutes: 20, sort_order: 1 },
        { id: 2, code: 'clean', name: '深度清洁护理', category: '基础护理', price_cents: 29800, price_text: '¥298', unit: '次', minutes: 45, sort_order: 2 },
        { id: 3, code: 'root', name: '深层护理', category: '深层护理', price_cents: 128000, price_text: '¥1,280', unit: '次', minutes: 90, sort_order: 3 },
        { id: 4, code: 'fill', name: '牙齿修补', category: '牙齿修补', price_cents: 98000, price_text: '¥980', unit: '颗', minutes: 60, sort_order: 4 },
        { id: 5, code: 'crown', name: '冠部修复', category: '冠部修复', price_cents: 380000, price_text: '¥3,800', unit: '颗', minutes: 90, sort_order: 5 },
        { id: 6, code: 'impression', name: '冠部取模', category: '冠部修复', price_cents: 80000, price_text: '¥800', unit: '次', minutes: 45, sort_order: 6 },
        { id: 7, code: 'whitening', name: '外观改善护理', category: '外观改善', price_cents: 168000, price_text: '¥1,680', unit: '次', minutes: 60, sort_order: 7 },
        { id: 8, code: 'recheck', name: '定期复查', category: '基础护理', price_cents: 0, price_text: '免费', unit: '次', minutes: 15, sort_order: 8 },
    ]
}

function doctors() {
    return [
        {
            id: 1,
            name: '林知远',
            initial: '林',
            title: '资深顾问',
            specialty: '冠部修复',
            clinic: '静安门店',
            intro: '擅长后牙修补与冠部修复，方案沟通细致。',
            work_days: [1, 2, 3, 4, 5],
            slots: ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00'],
            sort_order: 1,
        },
        {
            id: 2,
            name: '陈默',
            initial: '陈',
            title: '顾问',
            specialty: '基础护理',
            clinic: '浦东门店',
            intro: '专注日常清洁与长期维护计划。',
            work_days: [3, 4, 5, 6, 7],
            slots: ['09:30', '10:30', '14:00', '15:30', '17:00'],
            sort_order: 2,
        },
        {
            id: 3,
            name: '苏晚',
            initial: '苏',
            title: '顾问',
            specialty: '牙齿修补',
            clinic: '静安门店',
            intro: '擅长前牙修补与外观改善，节奏轻缓。',
            work_days: [2, 3, 4, 5, 6],
            slots: ['10:00', '11:00', '13:30', '15:00', '16:30'],
            sort_order: 3,
        },
    ]
}

function stages(leadOffset) {
    return [
        { position: 1, title: '首次到店与方案确认', target_date: shift(-33), tooth: '46', guidance: '完成到店评估与方案沟通，确认服务内容。', status: 'done', completed_at: shift(-33) },
        { position: 2, title: '牙齿修补（46 号位）', target_date: shift(-19), tooth: '46', guidance: '按方案完成牙齿预备与修补，当天避免用该侧咬东西。', status: 'done', completed_at: shift(-19) },
        { position: 3, title: '冠部修复取模与试戴', target_date: shift(leadOffset), tooth: '46', guidance: '取模后约 7–10 天试戴，试戴时确认颜色与贴合效果。', status: 'planned', completed_at: null },
        { position: 4, title: '冠部粘接与回访', target_date: shift(leadOffset + 14), tooth: '46', guidance: '完成后 1 周回访使用情况，之后每 6 个月做一次深度清洁。', status: 'planned', completed_at: null },
    ]
}

function selfProfile(leadOffset) {
    return {
        id: 1,
        owner_id: 'demo-self',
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
        stages: stages(leadOffset),
        balance_cents: 0,
    }
}

function otherProfile(id, name, phone, patientNo, allergies, reviewed, planTitle, stageList) {
    return {
        id: id,
        owner_id: 'demo-' + id,
        owner_name: name,
        name: name,
        phone: phone,
        patient_no: patientNo,
        birth_date: '1988-03-12',
        sex: '男',
        allergies: allergies,
        allergy_reviewed: reviewed,
        plan_title: planTitle,
        plan_goal: '按约定节奏完成服务，保持日常维护。',
        plan_status: 'active',
        stages: stageList,
        balance_cents: 0,
    }
}

function build() {
    const doctor = doctors()[0]
    const lead = onDuty(doctor.work_days, 8)
    const self = selfProfile(lead)

    const visits = [
        {
            id: 1, owner_id: self.owner_id, owner_name: self.name,
            visit_date: shift(-33), doctor_name: '林知远',
            chief_complaint: '右上后牙不适一周，希望安排检查与修补。',
            diagnosis: '右上第一后牙，已安排修补。',
            guidance: '当天避免用该侧咬东西，按预约时间完成后续步骤；如有不适请联系门店。',
            items: [{ name: '到店评估', tooth: '46', quantity: 1, unit_cents: 32000, amount_cents: 32000 }],
            total_cents: 32000, paid_cents: 32000,
        },
        {
            id: 2, owner_id: self.owner_id, owner_name: self.name,
            visit_date: shift(-19), doctor_name: '林知远',
            chief_complaint: '按约到店，已完成牙齿预备。',
            diagnosis: '牙齿预备完成，可进入取模阶段。',
            guidance: '观察 1 周；若无不适，按预约时间取模制作冠部修复体。',
            items: [
                { name: '牙齿修补（后牙）', tooth: '46', quantity: 1, unit_cents: 98000, amount_cents: 98000 },
                { name: '牙齿修补辅材', tooth: '46', quantity: 1, unit_cents: 26800, amount_cents: 26800 },
            ],
            total_cents: 124800, paid_cents: 124800,
        },
        {
            id: 3, owner_id: 'demo-2', owner_name: '李青禾',
            visit_date: shift(-12), doctor_name: '陈默',
            chief_complaint: '日常清洁，希望了解维护节奏。',
            diagnosis: '整体状况良好，建议每 6 个月清洁一次。',
            guidance: '完成后 24 小时内减少咖啡、茶与深色饮品。',
            items: [{ name: '到店评估', tooth: '16', quantity: 1, unit_cents: 12000, amount_cents: 12000 }],
            total_cents: 12000, paid_cents: 12000,
        },
    ]

    const tasks = [
        {
            id: 1, owner_id: self.owner_id, owner_name: self.name,
            kind: 'recall', title: '冠部修复取模到店', due_date: shift(lead),
            status: 'open', guidance: '已为你预约取模，请提前 10 分钟到店；如有不适请先电话告知。',
            doctor_name: '林知远', feedback: '',
        },
        {
            id: 2, owner_id: self.owner_id, owner_name: self.name,
            kind: 'followup', title: '牙齿修补后 2 周回访', due_date: shift(-1),
            status: 'open', guidance: '本次服务体验如何？如有任何建议或不适，欢迎直接回复。',
            doctor_name: '林知远', feedback: '',
        },
        {
            id: 3, owner_id: self.owner_id, owner_name: self.name,
            kind: 'followup', title: '首次到店后回访', due_date: shift(-40),
            status: 'done', guidance: '确认已了解服务后的注意事项。',
            doctor_name: '林知远', feedback: '',
        },
        {
            id: 4, owner_id: 'demo-2', owner_name: '李青禾',
            kind: 'followup', title: '深度清洁后回访', due_date: shift(2),
            status: 'open', guidance: '清洁后一周内是否有明显不适？欢迎直接回复。',
            doctor_name: '陈默', feedback: '',
        },
    ]

    const appointments = [
        {
            id: 1, owner_id: self.owner_id, owner_name: self.name, patient_name: self.name,
            phone: self.phone, doctor_id: 1, doctor_name: '林知远',
            service_id: 5, service_name: '冠部修复', visit_date: shift(lead), visit_time: '10:00',
            status: 'confirmed', note: '冠部修复取模，提前到店',
        },
        {
            id: 2, owner_id: self.owner_id, owner_name: self.name, patient_name: self.name,
            phone: self.phone, doctor_id: 1, doctor_name: '林知远',
            service_id: 4, service_name: '牙齿修补', visit_date: shift(-19), visit_time: '10:00',
            status: 'completed', note: '',
        },
        // 另外两位顾客：用于门店工作台演示
        {
            id: 3, owner_id: 'demo-2', owner_name: '李青禾', patient_name: '李青禾',
            phone: '13900139000', doctor_id: 2, doctor_name: '陈默',
            service_id: 2, service_name: '深度清洁护理', visit_date: shift(1), visit_time: '14:30',
            status: 'confirmed', note: '',
        },
        {
            id: 4, owner_id: 'demo-3', owner_name: '王砚舟', patient_name: '王砚舟',
            phone: '13700137000', doctor_id: 1, doctor_name: '林知远',
            service_id: 4, service_name: '牙齿修补', visit_date: shift(3), visit_time: '09:00',
            status: 'pending', note: '希望尽早安排检查',
        },
        {
            id: 5, owner_id: 'demo-4', owner_name: '周予安', patient_name: '周予安',
            phone: '13600136000', doctor_id: 3, doctor_name: '苏晚',
            service_id: 7, service_name: '外观改善护理', visit_date: shift(5), visit_time: '15:00',
            status: 'pending', note: '',
        },
    ]

    const patients = {
        'demo-self': self,
        'demo-2': otherProfile(2, '李青禾', '13900139000', 'A-20260418', '', false, '日常清洁与维护', [
            { position: 1, title: '首次到店与方案确认', target_date: shift(-12), tooth: '16', guidance: '完成到店评估。', status: 'done', completed_at: shift(-12) },
            { position: 2, title: '深度清洁护理', target_date: shift(1), tooth: '16', guidance: '完成后 24 小时内避免深色饮品。', status: 'planned', completed_at: null },
        ]),
        'demo-3': otherProfile(3, '王砚舟', '13700137000', 'A-20260502', '对橡胶类材料有不良反应', true, '左上后牙修补', [
            { position: 1, title: '首次到店与方案确认', target_date: shift(-5), tooth: '26', guidance: '确认修补方案。', status: 'done', completed_at: shift(-5) },
            { position: 2, title: '牙齿修补（26 号位）', target_date: shift(3), tooth: '26', guidance: '当天避免用该侧咬东西。', status: 'planned', completed_at: null },
        ]),
        'demo-4': otherProfile(4, '周予安', '13600136000', 'A-20260511', '', false, '外观改善护理', [
            { position: 1, title: '外观改善护理', target_date: shift(5), tooth: '11', guidance: '护理后一周内减少咖啡与茶饮。', status: 'planned', completed_at: null },
        ]),
    }

    return {
        profile: self,
        services: services(),
        doctors: doctors(),
        appointments: appointments,
        visits: visits,
        tasks: tasks,
        patients: patients,
        staff: null,
    }
}

function read() {
    let state = null
    try {
        state = wx.getStorageSync(KEY)
    } catch (e) {
        state = null
    }
    if (!state || !state.profile) {
        state = build()
        write(state)
    }
    return state
}

function write(state) {
    try {
        wx.setStorageSync(KEY, state)
    } catch (e) {
        // 存储满了也不影响浏览
    }
}

function clone(value) {
    return JSON.parse(JSON.stringify(value))
}

function nextId(list) {
    let max = 0
    list.forEach((row) => {
        if (Number(row.id) > max) max = Number(row.id)
    })
    return max + 1
}

// ---------- 与 api.js 同名的方法 ----------

async function getSession() {
    return { user: { id: 'demo-self', email: 'demo@cishu.local' }, demo: true }
}

async function signOut() {
    setDemo(false)
}

async function getProfile() {
    return clone(read().profile)
}

async function listServices() {
    return clone(read().services)
}

async function listDoctors() {
    return clone(read().doctors)
}

async function listAppointments() {
    const state = read()
    const mine = state.appointments.filter((row) => row.owner_id === state.profile.owner_id)
    return clone(mine)
}

async function listBookedSlots(doctorId, dateISO) {
    const state = read()
    return state.appointments
        .filter((row) => Number(row.doctor_id) === Number(doctorId) && row.visit_date === dateISO)
        .filter((row) => row.status === 'pending' || row.status === 'confirmed')
        .map((row) => row.visit_time)
}

async function createAppointment(payload) {
    const state = read()
    const taken = state.appointments.filter((row) =>
        Number(row.doctor_id) === Number(payload.doctor_id) &&
        row.visit_date === payload.visit_date &&
        row.visit_time === payload.visit_time &&
        (row.status === 'pending' || row.status === 'confirmed'))
    if (taken.length) {
        const error = new Error('这个时段刚被约走了，换一个时间试试')
        error.code = '23505'
        throw error
    }
    const row = Object.assign({}, payload, {
        id: nextId(state.appointments),
        owner_id: state.profile.owner_id,
        owner_name: state.profile.name,
        patient_name: state.profile.name,
        phone: state.profile.phone,
        status: 'pending',
    })
    state.appointments.push(row)
    write(state)
    return clone(row)
}

async function cancelAppointment(id) {
    const state = read()
    state.appointments.forEach((row) => {
        if (String(row.id) === String(id)) row.status = 'cancelled'
    })
    write(state)
    return true
}

async function listVisits() {
    const state = read()
    return clone(state.visits.filter((row) => row.owner_id === state.profile.owner_id))
}

async function listTasks() {
    const state = read()
    return clone(state.tasks.filter((row) => row.owner_id === state.profile.owner_id))
}

async function submitFeedback(id, feedback) {
    const state = read()
    state.tasks.forEach((row) => {
        if (String(row.id) === String(id)) {
            row.status = 'feedback'
            row.feedback = feedback
        }
    })
    write(state)
    return true
}

async function saveProfile(id, payload) {
    const state = read()
    state.profile = Object.assign({}, state.profile, payload)
    state.profile.id = state.profile.id || 1
    write(state)
    return clone(state.profile)
}

async function seedDemo() {
    const state = build()
    write(state)
    return clone(state.profile)
}

// ---------- 门店工作台 ----------

async function getStaff() {
    return clone(read().staff)
}

async function claimStaff(code, name) {
    if (String(code || '').trim().toUpperCase() !== 'DENTAL2026') {
        throw new Error('邀请码不正确')
    }
    const state = read()
    state.staff = { id: 1, name: name || '门店同事', role: 'front_desk', active: true }
    write(state)
    return clone(state.staff)
}

async function listStaffAppointments(fromDate) {
    const state = read()
    return clone(state.appointments.filter((row) => row.visit_date >= fromDate))
}

async function staffSetAppointmentStatus(id, status) {
    const state = read()
    state.appointments.forEach((row) => {
        if (String(row.id) === String(id)) row.status = status
    })
    write(state)
    return true
}

async function getPatientByOwner(ownerId) {
    const state = read()
    const row = state.patients[ownerId]
    return row ? clone(row) : null
}

async function listPatientVisits(ownerId) {
    const state = read()
    return clone(state.visits.filter((row) => row.owner_id === ownerId))
}

async function listPatientTasks(ownerId) {
    const state = read()
    return clone(state.tasks.filter((row) => row.owner_id === ownerId))
}

async function staffSaveStages(profileId, stageList) {
    const state = read()
    Object.keys(state.patients).forEach((key) => {
        const row = state.patients[key]
        if (String(row.id) === String(profileId)) row.stages = stageList
    })
    if (String(state.profile.id) === String(profileId)) state.profile.stages = stageList
    write(state)
    return true
}

async function staffCreateTask(payload) {
    const state = read()
    const row = Object.assign({}, payload, { id: nextId(state.tasks), status: 'open', feedback: '' })
    state.tasks.push(row)
    write(state)
    return clone(row)
}

module.exports = {
    isDemo,
    setDemo,
    getSession,
    signOut,
    getProfile,
    listServices,
    listDoctors,
    listAppointments,
    listBookedSlots,
    createAppointment,
    cancelAppointment,
    listVisits,
    listTasks,
    submitFeedback,
    saveProfile,
    seedDemo,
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
