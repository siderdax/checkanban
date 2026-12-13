export default defineAppConfig({
  ui: {
    colors: {
      primary: 'emerald',
      neutral: 'stone'
    },
    // Content reads one type step larger than the chrome (see .content-scale in main.css)
    dashboardPanel: { slots: { body: 'content-scale' } },
    slideover: { slots: { body: 'content-scale' } }
  }
})
