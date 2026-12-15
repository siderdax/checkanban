# Chickanban

- Nuxt 4 + Nuxt UI 4 (Dashboard 컴포넌트) + Tailwind CSS 4, 한국어 UI
- UI 문구는 최소로. 설명 문장 대신 아이콘·배지·빈 상태 한 줄
- 업무 도구는 `server/lib/ops.ts` 한 곳에 정의 → LangGraph 에이전트와 `/mcp`가 공유
- 주간 = 지난주 금요일 ~ 이번 주 목요일 (`shared/dates.ts` `reportWeek`)
- 보고일 하루 = 전날 16:00 ~ 당일 16:00 (`reportDay`, 일지·활동·일간/주간). 캘린더·마감일은 0시 기준. 일간/주간 화면의 기본 날짜는 16시 이후에도 오늘
- 일간/주간의 상태·진행률은 그 보고일 마감 시점 값 (활동 이력에서 역산, 지금 값 아님)
- 변경 후 `pnpm typecheck && pnpm test && pnpm test:e2e`
