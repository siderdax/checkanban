# Chickanban 🐔

치킨(chicken) + 칸반(kanban). 마스코트는 닭.

개인 업무 칸반. Nuxt 4 + Nuxt UI 4 + SQLite + LangGraph 에이전트.

- **보드**: 상태(시작 전 · 개발 중 · 테스트 중 · 리뷰 중 · 완료) × 프로젝트 레인, 드래그로 이동. 완료 열은 오늘/7일/30일
- **프로젝트**: 추가·편집(이름·색·보드 표시)·삭제·순서. 19가지 파스텔 색, 새 프로젝트는 아직 안 쓴 색으로 시작. 프로젝트 색이 곧 캘린더 색
- **작업 상세**: 속성(상태·프로젝트·마감일·진행률·수행내역), 마크다운 문서 본문(`/` 블록 메뉴), 작업 일지, 변경 기록
- **목록**: 정렬·검색·필터 테이블
- **일간**: 그날 진행한 작업(일지 + 상태 변화 + 생성/완료), 프로젝트별. 바로 일지 기록, 마크다운 복사
- **주간**: **지난주 금요일 ~ 이번 주 목요일**. 프로젝트별/일자별 보기, 마크다운 복사. 주말은 기록 있을 때만 표시
- **캘린더** (`/calendar/{day|week|month|year}/{날짜}`, [nuxt-ui-templates/calendar](https://github.com/nuxt-ui-templates/calendar) 기반): 작업은 생성일 → 마감일 종일 막대(프로젝트 = 캘린더 색), 막대를 끌거나 늘려 마감일 변경, 클릭하면 작업 열기. 시간 일정은 그리드에서 끌어 만들기·이동·크기 조절, 빠른 일정("내일 오후 3시 회의"), 완료 작업 표시 토글, 오프라인 변경 보관
- **에이전트**: 앱 안 채팅(LangGraph). 작업 검색·생성·수정, 일지 기록, 일간/주간 리포트
- **자동 갱신**: MCP·에이전트·다른 탭에서 바꾼 내용이 새로고침 없이 반영(SSE `/api/changes`, 신호만 보내고 화면이 다시 조회). 열어 둔 작업 창은 다시 불러오지 않고, 드래그 중이거나 일정 편집 중이면 끝난 뒤 반영. MCP·에이전트·API 토큰으로 바꾼 것은 우측 하단 토스트로 알림(누르면 작업 열림)
- **MCP**: `/mcp` — 외부 에이전트(Hermes 등)가 같은 도구로 칸반 관리. [docs/hermes.md](docs/hermes.md)
- 단축키: `n` 새 작업 · `a` 에이전트 · `⌘K` 검색 · `g b/l/d/w/c/p` 이동 · 일간/주간/캘린더 `←` `→` `t` · 캘린더 `d` `w` `m` `y`, `n` 새 일정

## 실행

```bash
pnpm install
cp .env.example .env          # NUXT_APP_SECRET, OPENAI_* 설정
pnpm dev                      # http://localhost:3310
pnpm agent:dev                # 에이전트 서버 :2125 (채팅용)
```

### 운영 (Docker Compose)

```bash
docker compose up -d --build   # app :3320 (APP_PORT) + agent, DB는 볼륨 app-data의 /data/checkanban.db
```

- 설정은 `.env`(compose가 읽는다): `NUXT_APP_SECRET`, `NUXT_OAUTH_*`, `NUXT_AUTH_ALLOWED_EMAILS`, `NUXT_AUTH_OPEN`, `OPENAI_*`.
- nginx는 `~/Projects/nginx`의 `conf.d/chick.steelcup.net.conf`가 `:3320`으로 프록시, 인증서는 호스트 certbot(webroot, 자동 갱신).
- 개발(`pnpm dev`)은 `data/checkanban.db`를 따로 쓴다. 운영 DB와 섞이지 않는다.

로그인은 **GitHub / Google** (nuxt-auth-utils). `.env.example`의 `NUXT_OAUTH_*`를 채우면 해당 버튼이 나타나고, 콜백은 `https://<도메인>/auth/github`, `/auth/google`.
- 목업 계정의 데이터는 주인이 이어받는다: `AUTH_ALLOWED_EMAILS`의 이메일, 목록이 없으면 처음 로그인한 사람. 목록이 있으면 목록의 이메일만 가입 가능하고, `AUTH_OPEN=1`이면 누구나 가입해 자기 데이터만 본다(주인은 여전히 목록의 이메일). 같은 이메일의 다른 제공자는 같은 계정으로 본다.
- 목업 로그인(버튼 한 번)은 개발에서만 기본 on, 운영에서는 `AUTH_MOCK=1`을 줘야 켜진다.
- 언어는 설정 > 화면에서 자동 / English / 한국어.

## 데이터 모델

| 테이블 | 내용 |
| --- | --- |
| `tasks` | 제목, 상태, 프로젝트, 진행률(0–100), 수행내역, 본문(markdown), 마감일(범위 가능), 정렬값, 완료 시각 |
| `worklogs` | 작업별 날짜 단위 일지 — 일간/주간 리포트의 근거 |
| `activities` | 상태·진행률·제목·본문 등 변경 이력. 텍스트 변경은 하루 1건으로 합침 |
| `projects` | 이름, 색, 순서, 보드 숨김 |
| `api_tokens` | MCP/REST용 Bearer 토큰(해시 저장) |

날짜 경계는 `APP_TIMEZONE`(기본 Asia/Seoul).

## 테스트

```bash
pnpm test        # 단위: 주간 범위, 저장소, 에이전트/MCP 도구
pnpm test:e2e    # 빌드 후 앱 :3311 + 에이전트 :2126 + 목업 LLM :4110 (.data/e2e.db)
pnpm typecheck
```

## 구조

```
app/        페이지(보드·목록·일간·주간·캘린더·프로젝트·설정), 컴포넌트, composables
server/     API, 인증 미들웨어(세션 + Bearer), /mcp, lib/ops.ts(에이전트·MCP 공용 도구)
            /api/agent는 utils/agent-gateway.ts가 허용한 채팅 요청만, 본인 대화에 대해서만 넘긴다
agent/      LangGraph deep agent (도구 = server/lib/ops.ts)
shared/     타입, zod 스키마, 날짜 유틸(reportWeek), 캘린더 배치(calendar.ts)
docs/       리서치(Nuxt UI 템플릿), Hermes 연동
```
