// Apply the saved accent color before the first render (server and client).
export default defineNuxtPlugin(() => {
  const { cookie } = useTheme()
  if (isPrimaryColor(cookie.value)) useAppConfig().ui.colors.primary = cookie.value
})
