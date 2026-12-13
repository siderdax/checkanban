export function useChatPanel() {
  const open = useState('chat-open', () => false)
  const pendingPrompt = useState('chat-pending', () => '')
  const sessionKey = useState('chat-session', () => 0)

  function openChat(prompt = '') {
    if (prompt) pendingPrompt.value = prompt
    open.value = true
  }

  function resetChat() {
    if (import.meta.client) localStorage.removeItem('checkanban-thread')
    sessionKey.value += 1
  }

  return { open, pendingPrompt, sessionKey, openChat, resetChat }
}
