import { describe, expect, it } from 'vitest'
import { lightFormat } from 'date-fns'
import { parseQuickEvent } from '../../app/utils/quickEvent'

// Monday 2026-12-14, 09:00 local
const now = new Date(2026, 11, 14, 9, 0)
const fmt = (date: Date) => lightFormat(date, 'yyyy-MM-dd HH:mm')

describe('parseQuickEvent (Korean)', () => {
  it.each([
    ['내일 오후 3시 회의', '회의', '2026-12-15 15:00', '2026-12-15 16:00', false],
    ['금요일 10:30~12시 코드 리뷰', '코드 리뷰', '2026-12-18 10:30', '2026-12-18 12:00', false],
    ['다음 주 화요일 2시 반에 데모', '데모', '2026-12-22 14:30', '2026-12-22 15:30', false],
    ['12/20 워크숍', '워크숍', '2026-12-20 00:00', '2026-12-21 00:00', true],
    ['스탠드업 9:15', '스탠드업', '2026-12-14 09:15', '2026-12-14 10:15', false],
    ['1월 3일 오전 11시부터 오후 1시까지 점심 미팅', '점심 미팅', '2027-01-03 11:00', '2027-01-03 13:00', false]
  ])('%s', async (input, title, start, end, allDay) => {
    const event = (await parseQuickEvent(input, now))!
    expect(event.title).toBe(title)
    expect(fmt(event.start)).toBe(start)
    expect(fmt(event.end)).toBe(end)
    expect(event.allDay).toBe(allDay)
  })

  it('returns null without a date or time', async () => {
    expect(await parseQuickEvent('그냥 메모', now)).toBeNull()
  })
})
