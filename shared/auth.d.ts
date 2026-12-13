import type { AuthUser } from './types'

declare module '#auth-utils' {
  interface User extends AuthUser {}
}

export {}
