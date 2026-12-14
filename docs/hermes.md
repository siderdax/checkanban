# Hermes 연동 (MCP)

Chickanban은 `/mcp`에 MCP 서버(Streamable HTTP, stateless, JSON 응답)를 연다. 앱 내 에이전트와 같은 도구(`server/lib/ops.ts`)를 쓴다.

## 1. 토큰 발급

로그인한 뒤 계정 메뉴 → 설정 → **토큰 발급**. 토큰은 한 번만 표시된다(DB에는 SHA-256 해시만 저장). 토큰은 발급한 계정의 데이터만 다룬다.

## 2. 클라이언트 설정

일반 MCP 클라이언트(JSON):

```json
{
  "mcpServers": {
    "chickanban": {
      "url": "https://chick.steelcup.net/mcp",
      "headers": { "Authorization": "Bearer ckb_..." }
    }
  }
}
```

Hermes Agent(`~/.hermes/config.yaml`) 예시 — 버전에 따라 키 이름을 확인할 것:

```yaml
mcp_servers:
  chickanban:
    url: "https://chick.steelcup.net/mcp"
    headers:
      Authorization: "Bearer ckb_..."
```

로컬 개발 서버는 `http://localhost:3310/mcp`.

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
| `list_projects` / `create_project` / `update_project` | 프로젝트 (이름·색·보드 표시 수정) |
| `list_events` | 캘린더 일정(시간·종일) 조회, 작업 막대 제외 |
| `create_event` / `update_event` / `delete_event` | 일정 생성·수정·삭제 (`startTime` 없으면 종일) |

## REST

같은 토큰으로 `/api/*`도 호출할 수 있다 (`Authorization: Bearer ...`). 예: `GET /api/reports/weekly?date=2026-12-11`.

## 확인

```bash
curl -s -X POST https://chick.steelcup.net/mcp \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```
