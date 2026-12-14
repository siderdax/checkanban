import type { TaskStatus } from '#shared/types'

export const statusLabel = (status: TaskStatus) => tr(`status.${status}`)

/** What an unnamed calendar event is called, on its ghost and once saved */
export const defaultTitle = () => tr('calendar.defaultTitle')

/** The server names the no-project calendar in Korean; show it in the current language */
export const calendarName = (calendar: { id: string, name: string }) => calendar.id === 'none' ? tr('calendar.none') : calendar.name
