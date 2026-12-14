import type { H3Event } from 'h3'

export const LOGIN_REDIRECT_COOKIE = 'login-redirect'

// nuxt-auth-utils' OAuth handlers type their event as its own `RequestEvent`, which
// the h3 helpers don't accept in the types although it is the same object at runtime.
// Every conversion is here so the route files stay plain.
type LoginEvent = Parameters<typeof setUserSession>[0]
const asH3 = (event: LoginEvent) => event as unknown as H3Event

/** Only paths on this site, so the login cannot be used to bounce somewhere else */
export function safeRedirect(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/'
}

/** Back to the login page with a reason the page can show */
export function loginFailed(event: LoginEvent, reason: 'github' | 'google' | 'denied') {
  return sendRedirect(asH3(event), `/login?error=${reason}`)
}

/** The tail of every provider callback: apply the policy, start the session, go where the user was headed */
export async function finishLogin(
  event: LoginEvent,
  identity: { provider: 'github' | 'google', providerId: string, name: string, email?: string | null, avatar?: string | null }
) {
  const h3 = asH3(event)
  const config = useRuntimeConfig(h3)
  const user = useRepository().signIn(identity, {
    allowedEmails: String(config.authAllowedEmails || '').split(',').map(item => item.trim()).filter(Boolean),
    open: Boolean(config.authOpen)
  })
  if (!user) {
    // So the owner can see which address to add to the allowed list
    console.warn(`[auth] denied ${identity.provider} login: ${identity.email || '(no email)'}`)
    return loginFailed(event, 'denied')
  }

  await setUserSession(event, { user, loggedInAt: new Date().toISOString() })
  const target = safeRedirect(getCookie(h3, LOGIN_REDIRECT_COOKIE))
  deleteCookie(h3, LOGIN_REDIRECT_COOKIE)
  return sendRedirect(h3, target)
}
