export default defineOAuthGoogleEventHandler({
  config: { scope: ['openid', 'email', 'profile'] },
  onSuccess(event, { user }) {
    // An unverified address must not be able to claim somebody else's account by email
    if (user.email_verified === false) return loginFailed(event, 'google')
    return finishLogin(event, {
      provider: 'google',
      providerId: String(user.sub),
      name: user.name || '',
      email: user.email,
      avatar: user.picture
    })
  },
  onError(event, error) {
    console.error('Google OAuth error:', error)
    return loginFailed(event, 'google')
  }
})
