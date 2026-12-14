export default defineOAuthGitHubEventHandler({
  config: { emailRequired: true },
  onSuccess(event, { user }) {
    return finishLogin(event, {
      provider: 'github',
      providerId: String(user.id),
      name: user.name || user.login || '',
      email: user.email,
      avatar: user.avatar_url
    })
  },
  onError(event, error) {
    console.error('GitHub OAuth error:', error)
    return loginFailed(event, 'github')
  }
})
