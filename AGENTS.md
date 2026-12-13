# Checkanban

- Nuxt 4 + Nuxt UI 4 (Dashboard 컴포넌트) + Tailwind CSS 4, 한국어 UI
- UI 문구는 최소로. 설명 문장 대신 아이콘·배지·빈 상태 한 줄
- 업무 도구는 `server/lib/ops.ts` 한 곳에 정의 → LangGraph 에이전트와 `/mcp`가 공유
- 주간 = 지난주 금요일 ~ 이번 주 목요일 (`shared/dates.ts` `reportWeek`)
- 변경 후 `pnpm typecheck && pnpm test && pnpm test:e2e`
