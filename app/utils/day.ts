import { longDay, shortDay, weekdayLabel } from '#shared/dates'

// The shared day labels, in the language the app is showing right now
export const dayShort = (day: string) => shortDay(day, currentLocale())
export const dayLong = (day: string) => longDay(day, currentLocale())
export const dayWeekday = (day: string) => weekdayLabel(day, currentLocale())
