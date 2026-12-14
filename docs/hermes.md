# Hermes 연동 (MCP)

Checkanban은 `/mcp`에 MCP 서버(Streamable HTTP, stateless, JSON 응답)를 연다. 앱 내 에이전트와 같은 도구(`server/lib/ops.ts`)를 쓴다.

## 1. 토큰 발급

앱 → 설정 → **토큰 발급**. 토큰은 한 번만 표시된다(DB에는 SHA-256 해시만 저장).

## 2. 클라이언트 설정

일반 MCP 클라이언트(JSON):

```json
{
  "mcpServers": {
    "checkanban": {
      "url": "http://localhost:3310/mcp",
      "headers": { "Authorization": "Bearer ckb_..." }
    }
  }
}
```

Hermes Agent(`~/.hermes/config.yaml`) 예시 — 버전에 따라 키 이름을 확인할 것:

```yaml
mcp_servers:
  checkanban:
    url: "http://localhost:3310/mcp"
    headers:
      Authorization: "Bearer ckb_..."
```

## 3. 도구

| 이름 | 설명 |
| --- | --- |
| `board_overview` | 상태별 수, 마감 지남/임박, 진행 중 목록 |
| `search_tasks` | 키워드·상태·프로젝트 검색 (기본 미완료만) |
| `get_task` | 속성 + 본문 + 일지 + 이력 |
| `create_task` / `update_task` | 생성·수정 (프로젝트는 이름으로, 없으면 생성) |
| `add_worklog` | 그날 한 일 기록 |
| `daily_report` | 날짜별 진행 작업 |
| `weekly_report` | 지난주 금 ~ 이번 주 목 |
| `schedule` | 기간 내 일정(생성일 → 마감일), 기본 오늘부터 14일 |
| `list_projects` / `create_project` | 프로젝트 |

## REST

같은 토큰으로 `/api/*`도 호출할 수 있다 (`Authorization: Bearer ...`). 예: `GET /api/reports/weekly?date=2026-12-11`.

## 확인

```bash
curl -s -X POST http://localhost:3310/mcp \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```
