const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function pad(n) {
    return n < 10 ? '0' + n : String(n)
}

function toISO(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

function todayISO() {
    return toISO(new Date())
}

function addDays(days) {
    const now = new Date()
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Number(days || 0))
    return toISO(d)
}

function parseISO(iso) {
    if (!iso) return null
    const parts = String(iso).slice(0, 10).split('-')
    if (parts.length !== 3) return null
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
}

function monthDay(iso) {
    const d = parseISO(iso)
    if (!d) return ''
    return (d.getMonth() + 1) + '月' + d.getDate() + '日'
}

function weekday(iso) {
    const d = parseISO(iso)
    return d ? WEEK[d.getDay()] : ''
}

function shortDate(iso) {
    const d = parseISO(iso)
    if (!d) return ''
    return (d.getMonth() + 1) + '/' + d.getDate()
}

function money(cents) {
    const n = Number(cents || 0) / 100
    const fixed = n.toFixed(2)
    const parts = fixed.split('.')
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    return '¥' + parts[0] + '.' + parts[1]
}

function moneyShort(cents) {
    const n = Number(cents || 0) / 100
    if (n >= 10000) return '¥' + (n / 10000).toFixed(1) + '万'
    return '¥' + n.toFixed(0)
}

function daysUntil(iso) {
    const target = parseISO(iso)
    if (!target) return 0
    const now = parseISO(todayISO())
    return Math.round((target.getTime() - now.getTime()) / 86400000)
}

function dueLabel(iso) {
    const d = daysUntil(iso)
    if (d < 0) return '已逾期 ' + Math.abs(d) + ' 天'
    if (d === 0) return '今天到期'
    if (d === 1) return '明天到期'
    if (d <= 7) return d + ' 天后到期'
    return monthDay(iso) + ' 到期'
}

function nextDays(count) {
    const list = []
    const base = new Date()
    for (let i = 0; i < count; i++) {
        const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i)
        list.push({
            iso: toISO(d),
            day: d.getDate(),
            month: d.getMonth() + 1,
            week: WEEK[d.getDay()],
            isToday: i === 0,
        })
    }
    return list
}

function stageView(stages) {
    const list = Array.isArray(stages) ? stages : []
    const done = list.filter((s) => s.status === 'done').length
    const percent = list.length ? Math.round((done / list.length) * 100) : 0
    let currentFound = false
    const view = list.map((s, index) => {
        const isDone = s.status === 'done'
        let state = 'done'
        let stateText = '已完成'
        if (!isDone && !currentFound) {
            currentFound = true
            state = 'current'
            stateText = '进行中'
        } else if (!isDone) {
            state = 'todo'
            stateText = '待开始'
        }
        return {
            id: s.id || index,
            position: s.position || index + 1,
            title: s.title || '',
            target_date: s.target_date || '',
            target_text: monthDay(s.target_date),
            tooth: s.tooth || '全口',
            guidance: s.guidance || '',
            state: state,
            stateText: stateText,
            completed_at: s.completed_at || '',
        }
    })
    return { list: view, done: done, total: list.length, percent: percent }
}

module.exports = {
    todayISO,
    addDays,
    monthDay,
    weekday,
    shortDate,
    money,
    moneyShort,
    daysUntil,
    dueLabel,
    nextDays,
    stageView,
}
