# Nuxt UI 템플릿 / 쇼케이스 리서치 (Chickanban용)

조사일: 2026-12-13. 대상: Nuxt UI 4.x (Tailwind 4).

출처:
- `nuxt-ui-templates/dashboard` (main 브랜치, raw 소스 직접 확인)
- `nuxt-ui-templates/chat` (main 브랜치)
- https://ui.nuxt.com/showcase (카탈로그와 각 사이트의 공개 랜딩 페이지)
- 로컬 문서 `/home/kyi/Projects/idea-note/docs/nuxt-ui/llms-full.txt`

아래 코드 블록은 실제 소스를 복사한 것이다. 길이 때문에 일부 줄은 `...`로 생략했다. 추정이나 의견은 "관찰/권고"로 구분해 적었다.

---

## 1. 대시보드 템플릿 레이아웃 구조

### 1.1 파일 구성 (dashboard 템플릿)

```
app/app.vue                  UApp > NuxtLoadingIndicator > NuxtLayout > NuxtPage
app/layouts/default.vue      UDashboardGroup + UDashboardSidebar + UDashboardSearch + <slot/>
app/pages/index.vue          UDashboardPanel#home  (Navbar + Toolbar + body)
app/pages/inbox.vue          패널 2개 (목록 resizable + 상세) + 모바일 USlideover
app/pages/customers.vue      UDashboardPanel#customers + UTable
app/pages/settings.vue       UDashboardPanel + UNavigationMenu(highlight) + <NuxtPage/> (중첩 라우트)
app/components/UserMenu.vue / TeamsMenu.vue / NotificationsSlideover.vue
app/composables/useDashboard.ts   전역 단축키 + createSharedComposable
app/app.config.ts, app/assets/css/main.css, nuxt.config.ts
```

### 1.2 app.vue / nuxt.config / CSS / app.config

```vue
<!-- app/app.vue -->
<template>
  <UApp>
    <NuxtLoadingIndicator />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
```

```ts
// nuxt.config.ts (발췌)
modules: ['@nuxt/eslint', '@nuxt/ui', '@vueuse/nuxt'],
css: ['~/assets/css/main.css'],
ui: { eslint: { rules: { 'no-unknown-classes': 'error', 'no-conflicting-classes': 'error', 'no-palette-colors': 'error' } } },
```

```css
/* app/assets/css/main.css */
@import "tailwindcss" theme(static);
@import "@nuxt/ui";
@theme static {
  --font-sans: 'Public Sans', sans-serif;
  --color-green-50: #EFFDF5;  /* ... 50~950 커스텀 팔레트 */
}
```

```ts
// app/app.config.ts
export default defineAppConfig({ ui: { colors: { primary: 'green', neutral: 'zinc' } } })
```

- `@vueuse/nuxt`가 필수 모듈이다. `useBreakpoints`, `createSharedComposable`, `formatTimeAgo`를 쓴다.
- `no-palette-colors` ESLint 룰은 `bg-green-500` 같은 팔레트 직접 지정을 막고 `text-muted`, `bg-elevated` 같은 시맨틱 토큰을 쓰게 한다.
- 시맨틱 토큰은 `text-highlighted`, `text-toned`, `text-muted`, `text-dimmed`, `bg-elevated`, `bg-default`, `border-default`, `ring-default`다. 다크모드 대응이 자동이다.

### 1.3 layouts/default.vue (핵심 골격)

```vue
<template>
  <UDashboardGroup unit="rem">
    <UDashboardSidebar
      id="default"
      v-model:open="open"
      collapsible
      resizable
      class="bg-elevated/25"
      :ui="{ footer: 'lg:border-t lg:border-default' }"
    >
      <template #header="{ collapsed }">
        <TeamsMenu :collapsed="collapsed" />
      </template>

      <template #default="{ collapsed }">
        <UDashboardSearchButton :collapsed="collapsed" class="bg-transparent ring-default" />

        <UNavigationMenu :collapsed="collapsed" :items="links[0]" orientation="vertical" tooltip popover />

        <UNavigationMenu :collapsed="collapsed" :items="links[1]" orientation="vertical" tooltip class="mt-auto" />
      </template>

      <template #footer="{ collapsed }">
        <UserMenu :collapsed="collapsed" />
      </template>
    </UDashboardSidebar>

    <UDashboardSearch :groups="groups" />

    <slot />

    <NotificationsSlideover />
  </UDashboardGroup>
</template>
```

포인트:
- `UDashboardGroup unit="rem"`: 크기 단위를 % 대신 rem으로 쓴다. 기본은 `%`이고, 사이드바 폭을 고정 rem으로 두려면 이 설정이 필요하다. 기본 스토리지는 cookie(`storage="cookie"`, `storage-key="dashboard"`, `persistent=true`)라서 SSR에서도 사이드바 크기와 접힘 상태가 유지된다. 내부적으로 `fixed inset-0 flex overflow-hidden`이다.
- 사이드바와 패널은 모두 `UDashboardGroup`의 직계 자식이다. 페이지는 `<UDashboardPanel>`만 루트로 둔다. `<slot />` 자리에 패널이 1개 또는 여러 개 들어온다.
- `v-model:open="open"`은 모바일(drawer)용이다. 링크의 `onSelect: () => { open.value = false }`로 이동 후 닫는다.
- `#header`, `#default`, `#footer` 슬롯은 모두 `{ collapsed }`를 받는다. collapsed일 때 라벨을 숨기는 패턴은 `label: collapsed ? undefined : '...'`, `:square="collapsed"`다.
- `UNavigationMenu`를 위아래 두 그룹으로 나눈다. 아래 그룹에 `class="mt-auto"`를 줘서 하단에 고정한다. 데이터는 `NavigationMenuItem[][]`(2차원 배열)다.
- 2차원 배열 `links`의 `links.flat()`을 `UDashboardSearch`의 groups로 재사용한다.
- `tooltip`은 collapsed 상태에서 툴팁을 보여주고, `popover`는 collapsed 상태에서 children을 팝오버로 보여준다.

### 1.4 NavigationMenuItem 실제 항목 형태

```ts
{ label: 'Inbox', icon: 'i-lucide-inbox', to: '/inbox', badge: '4',
  onSelect: () => { open.value = false } },
{ label: 'Settings', to: '/settings', icon: 'i-lucide-settings',
  defaultOpen: true, type: 'trigger',
  children: [{ label: 'General', to: '/settings', exact: true }, /* ... */] },
{ label: 'Feedback', icon: 'i-lucide-message-circle', to: 'https://...', target: '_blank' }
```

### 1.5 UDashboardSearch groups

```ts
const groups = computed(() => [{
  id: 'links', label: 'Go to', items: links.flat()
}, {
  id: 'code', label: 'Code',
  items: [{ id: 'source', label: 'View page source', icon: 'i-simple-icons-github', to: `...`, target: '_blank' }]
}])
```

- `UDashboardSearch`는 `Meta+K`로 열리는 CommandPalette 모달이다. `shortcut` prop(기본 `meta_k`), `v-model:open`, `v-model:search-term`, `:fuse="{ resultLimit: 42 }"`, `:color-mode="false"`(기본으로 들어가는 테마 전환 명령 제거)를 쓴다.
- `UDashboardSearchButton`은 사이드바 안 검색 버튼이다. `collapsed`를 받고 Kbd(`⌘K`)를 자동 표시한다.
- groups의 각 item에 `onSelect`를 주면 임의의 액션(예: "새 카드 만들기")을 실행하는 커맨드로도 쓸 수 있다. chat 템플릿이 `kbds: ['meta', 'o']`를 item에 넣는다.

### 1.6 패널 + Navbar + Toolbar (index.vue)

```vue
<UDashboardPanel id="home">
  <template #header>
    <UDashboardNavbar title="Home" :ui="{ right: 'gap-3' }">
      <template #leading>
        <UDashboardSidebarCollapse />
      </template>
      <template #right>
        <UTooltip text="Notifications" :kbds="['n']">
          <UButton color="neutral" variant="ghost" square @click="isNotificationsSlideoverOpen = true">
            <UChip color="error" inset><UIcon name="i-lucide-bell" class="size-5 shrink-0" /></UChip>
          </UButton>
        </UTooltip>
        <UDropdownMenu :items="items">
          <UButton icon="i-lucide-plus" size="md" class="rounded-full" />
        </UDropdownMenu>
      </template>
    </UDashboardNavbar>

    <UDashboardToolbar>
      <template #left>
        <HomeDateRangePicker v-model="range" class="-ms-1" />
        <HomePeriodSelect v-model="period" :range="range" />
      </template>
    </UDashboardToolbar>
  </template>

  <template #body>
    <HomeStats :period="period" :range="range" />
    ...
  </template>
</UDashboardPanel>
```

- `UDashboardPanel`의 슬롯은 `#header`(고정), `#body`(스크롤 + 패딩 `p-4 sm:p-6`, `flex-col gap-4 sm:gap-6`), `#footer`, 그리고 body 없이 쓰는 `#default`다. body 스크롤과 패딩을 피하려면 `#default`를 쓰거나 `:ui="{ body: 'p-0 sm:p-0' }"`로 덮어쓴다. chat 템플릿이 이 방식이다.
- `UDashboardNavbar`의 슬롯은 `#leading`, `#title`(또는 `title` prop), `#trailing`, `#left`, `#right`다. `#leading`에 `UDashboardSidebarCollapse`를 넣는 것이 모든 페이지의 공통 규칙이다. 모바일에서는 `UDashboardSidebarToggle`이 자동으로 나온다. `:toggle="false"`로 끌 수 있다.
- `UDashboardToolbar`는 Navbar 아래 2번째 줄(필터/뷰 컨트롤)이다. 슬롯은 `#left`, `#default`, `#right`다. 주석에 "-ms-1은 SidebarCollapse 버튼과 정렬하기 위한 것"이라고 적혀 있다.
- 패널 `id`는 필수에 가깝다. 같은 그룹에서 패널 상태(크기)를 저장할 때 구분하는 키다. 문서에도 "여러 페이지에서 쓰면 id를 지정하라"고 경고한다.
- `resizable` 패널은 루트가 단일 요소가 아니다(핸들이 형제로 렌더됨). 페이지 트랜지션을 쓰면 `<div class="flex flex-1">`로 감싸야 한다.

### 1.7 UserMenu / TeamsMenu (collapsed 대응 드롭다운)

```vue
<UDropdownMenu :items="items" :content="{ align: 'center', collisionPadding: 12 }"
  :ui="{ content: collapsed ? 'w-48' : 'w-(--reka-dropdown-menu-trigger-width)' }">
  <UButton
    v-bind="{ ...user, label: collapsed ? undefined : user?.name,
              trailingIcon: collapsed ? undefined : 'i-lucide-chevrons-up-down' }"
    color="neutral" variant="ghost" block :square="collapsed"
    class="data-[state=open]:bg-elevated" :ui="{ trailingIcon: 'text-dimmed' }" />
</UDropdownMenu>
```

- `user`에 `{ name, avatar: { src, alt } }`를 넣고 `v-bind`로 펼친다. UButton의 `avatar` prop이 그대로 먹는다.
- 메뉴 폭은 `w-(--reka-dropdown-menu-trigger-width)`로 트리거 폭에 맞춘다. 이 CSS 변수는 Reka UI가 제공한다.

### 1.8 테마(컬러) 선택기 + 컬러모드 (UserMenu)

```ts
const colorMode = useColorMode()
const appConfig = useAppConfig()
// 메뉴 항목
{ label: 'Theme', icon: 'i-lucide-palette', children: [
  { label: 'Primary', slot: 'chip', chip: appConfig.ui.colors.primary,
    content: { align: 'center', collisionPadding: 16 },
    children: colors.map(color => ({
      label: color, chip: color, slot: 'chip',
      checked: appConfig.ui.colors.primary === color, type: 'checkbox',
      onSelect: (e) => { e.preventDefault(); appConfig.ui.colors.primary = color }
    })) },
  { label: 'Neutral', /* neutrals 배열(slate, gray, zinc, ...)로 동일 */ }
]},
{ label: 'Appearance', icon: 'i-lucide-sun-moon', children: [
  { label: 'Light', icon: 'i-lucide-sun', type: 'checkbox', checked: colorMode.value === 'light',
    onSelect(e: Event) { e.preventDefault(); colorMode.preference = 'light' } },
  { label: 'Dark',  /* preference = 'dark' */ }
]}
```

```vue
<template #chip-leading="{ item }">
  <span class="rounded-full ring ring-bg bg-(--chip-light) dark:bg-(--chip-dark) size-2"
    :style="{ '--chip-light': `var(--color-${item.chip}-500)`, '--chip-dark': `var(--color-${item.chip}-400)` }" />
</template>
```

- `appConfig.ui.colors.primary = 'blue'`로 런타임에 테마 색을 바꾼다. 영속화는 템플릿에 없어서 직접 만들어야 한다(localStorage나 cookie에 저장 후 복원).
- 체크박스형 메뉴 항목에서 `e.preventDefault()`를 하지 않으면 메뉴가 닫힌다.
- `colorMode.preference`는 `'light' | 'dark' | 'system'`이다. 템플릿은 light/dark만 노출한다. `UColorModeButton`(chat 템플릿 Navbar)이라는 간단한 대안도 있다.
- `app.vue`의 theme-color meta는 `colorMode.value === 'dark' ? '#1b1718' : 'white'`로 계산한다.

---

## 2. 컴포넌트별 사용 패턴 & props 요약

| 컴포넌트 | 핵심 props / 슬롯 (실제 사용 기준) |
|---|---|
| `UDashboardGroup` | `unit="rem"`, `storage`(`cookie`/`local`), `storage-key`, `persistent` |
| `UDashboardSidebar` | `id`, `v-model:open`(모바일 drawer), `collapsible`, `resizable`, `min-size`, `default-size`, `max-size`, `collapsed-size`(기본 0, 단 `min-w-16`), `side`, `:menu="{ inset: true }"`, `:ui="{ footer }"`. 슬롯: `#header`/`#default`/`#footer`/`#body`/`#content`, 모두 `{ collapsed }` 제공 |
| `UDashboardSidebarCollapse` | 접기 버튼. 사이드바가 `collapsible`이어야 동작한다. Navbar `#leading`에 둔다 |
| `UDashboardPanel` | `id`, `resizable`, `default-size`, `min-size`, `max-size`, `:ui="{ root, body, handle }"`. 슬롯: `#header`/`#body`/`#footer`/`#default`/`#resize-handle` |
| `UDashboardNavbar` | `title`, `toggle`(bool), `:ui="{ left, right }"`. 슬롯: `#leading`/`#title`/`#trailing`/`#left`/`#right` |
| `UDashboardToolbar` | `#left`/`#default`/`#right`. 안에 `UNavigationMenu highlight`를 넣으면 탭형 서브 네비(settings 페이지)가 된다 |
| `UDashboardSearch` | `:groups`, `shortcut`, `v-model:open`, `v-model:search-term`, `fuse`, `color-mode`, `placeholder` |
| `UDashboardSearchButton` | `collapsed` |
| `UNavigationMenu` | `:items`(1차원 또는 2차원), `orientation="vertical"`, `:collapsed`, `tooltip`, `popover`, `highlight`, `:ui`. item 필드: `label`, `icon`, `to`, `badge`, `exact`, `children`, `type: 'trigger'`, `defaultOpen`, `kbds`, `onSelect`, `slot` |
| `UDropdownMenu` | `:items`(2차원 = 구분선 그룹), `:content="{ align, collisionPadding }"`. item: `type: 'label'/'separator'/'checkbox'`, `checked`, `onUpdateChecked`, `children`, `color: 'error'` |
| `USlideover` | `v-model:open`, `title`, `#body`, `#content`. 알림 패널과 모바일 상세에 사용 |
| `UModal` | `v-model:open`, `title`, `description`, `#body`. 트리거 버튼을 default 슬롯에 둔다. AddModal은 `UForm :schema`(zod) + `UFormField` |
| `UTabs` | `:items`, `v-model`, `:content="false"`, `size="xs"`. 콘텐츠 없이 필터 토글로 쓴다 |
| `UChip` | `color`, `:show`, `inset`. 읽지 않음 표시나 알림 점 |
| `UTooltip` | `text`, `:kbds`. 툴팁 안에 단축키 표시 |
| `UKbd` | `value`, `size`, `variant` |
| `useToast().add` | `{ title, description, icon, color: 'success', duration: 0, close: false, actions: [{ label, color, variant, onClick }] }` |

Toast 예 (inbox 전송 완료, 쿠키 동의):

```ts
toast.add({ title: 'Email sent', description: 'Your email has been sent successfully',
            icon: 'i-lucide-check-circle', color: 'success' })
toast.add({ title: '...', duration: 0, close: false,
  actions: [{ label: 'Accept', color: 'neutral', variant: 'outline', onClick: () => {} }] })
```

### 2.1 Nuxt UI 4 문서에서 확인한 컴포넌트 (로컬 llms-full.txt)

**UEditor (4.3+)**
- 콘텐츠 형식: `content-type="markdown" | "html" | "json"`. 생략하면 문자열은 html, 객체는 json으로 추정한다. 마크다운으로 저장하려면 `content-type="markdown"`을 명시한다.
- 기본 내장 확장: StarterKit, Placeholder, Image, Mention, Markdown(contentType이 markdown일 때). 확장은 `starter-kit`, `placeholder`, `image`, `mention`, `markdown` prop으로 설정하고, `extensions`에 TipTap 확장을 추가한다. 예: `Emoji`, `TextAlign.configure({ types: ['heading','paragraph'] })`.
- `placeholder`는 문자열 또는 `{ placeholder, mode: 'firstLine' | 'everyLine', includeChildren }`다.
- `:starter-kit="false"`는 순수 텍스트 에디터다. `:starter-kit="{ blockquote: false, headings: { levels: [1,2,3,4] } }"`처럼 일부만 끌 수도 있다.
- 툴바는 default 슬롯에서 `editor`를 받아 `UEditorToolbar`를 붙인다.

```vue
<UEditor v-slot="{ editor }" v-model="value" content-type="markdown" class="w-full min-h-21">
  <UEditorToolbar :editor="editor" :items="items" layout="bubble" />
</UEditor>
```

- `layout`은 `fixed`(상시), `bubble`(선택 시), `floating`(빈 줄)이다. `items`는 `EditorToolbarItem[][]`(2차원 = 그룹)다.
- 항목 `kind`의 종류: `undo`, `redo`, `heading`(+`level`), `bulletList`, `orderedList`, `blockquote`, `codeBlock`, `mark`(+`mark: 'bold'|'italic'|'underline'|'strike'|'code'`), `textAlign`(+`align`), `link`, `image` 등. 드롭다운 항목은 `{ icon, tooltip, content, items: [...] }`로 만든다.
- 보조 컴포넌트: `UEditorSuggestionMenu`(슬래시 명령), `UEditorMentionMenu`(@), `UEditorEmojiMenu`(:), `UEditorDragHandle`(블록 드래그). `handlers`로 커스텀 `kind`를 정의한다.
- `template ref.editor`로 TipTap Editor 인스턴스에 접근한다. 이 문서의 UEditor 예제는 `content-type="markdown"`과 `v-slot="{ editor }"` 조합이 기본이다.

**UInputDate / UCalendar**
- 값은 `@internationalized/date`의 `CalendarDate`다. `shallowRef(new CalendarDate(2022, 2, 3))`로 쓴다.
- `range` prop으로 `{ start, end }`를 받는다. `granularity: 'day' | 'hour' | 'minute' | 'second'`(CalendarDate는 day)다.
- 로케일은 `UApp`의 `locale` prop을 따른다. 한국어는 `import { ko } from '@nuxt/ui/locale'`를 쓰고 `<UApp :locale="ko">`로 지정한다.
- `UCalendar`: `v-model`, `range`, `multiple`, `type="month"|"year"`, `:number-of-months`.
- JS Date로 변환은 `date.toDate(getLocalTimeZone())`다. dashboard 템플릿의 `HomeDateRangePicker`는 `UPopover > UCalendar range :number-of-months="2"`에 프리셋 버튼(최근 7일 등)을 옆에 붙인 구조다.

**USelectMenu**
- 검색 가능한 select다. `v-model`, `:items`(문자열 배열 또는 객체 배열), `value-key="id"`(값만 바인딩), `by`(객체 비교 키), `multiple`, `:search-input`(커스텀 또는 `false`로 숨김), `class="w-48"`.
- item 필드: `label`, `icon`, `avatar`, `chip`, `disabled`, `type`, `onSelect`. 상태 필터(Backlog/Todo/In Progress/Done)를 icon과 함께 구성하는 것이 문서 예제다.
- 단순 선택은 `USelect`(dashboard의 status 필터), 검색과 다중선택이 필요하면 `USelectMenu`를 쓴다.

**UTable (TanStack Table v8 기반)**
- `:data`, `:columns`, `:loading`(+`loading-color`, `loading-animation`), `sticky`, `:meta`, `:ui`, `ref="table"` 후 `table.value.tableApi`로 TanStack API에 접근한다.
- `v-model:column-filters`, `v-model:column-visibility`, `v-model:row-selection`, `v-model:pagination`, `v-model:sorting` 등.
- 행 클릭은 `@select="(e, row) => ..."`다. 이 외에 `@contextmenu`, `@hover`도 있다. 체크박스 열 없이도 행을 클릭할 수 있게 한다.
- 그 밖의 기능: 행 확장, 그룹핑, 행 고정(4.6+), 컬럼 푸터, colspan, 컬럼 고정, 가상화.

---

## 3. 리스트+상세 / 테이블 / 검색 / 단축키 패턴

### 3.1 리스트+상세 분할 (inbox.vue)

핵심은 패널 2개를 `UDashboardGroup` 직계로 나란히 두는 것이다.

```vue
<UDashboardPanel id="inbox-1" :default-size="25" :min-size="20" :max-size="30" resizable>
  <UDashboardNavbar title="Inbox">
    <template #leading><UDashboardSidebarCollapse /></template>
    <template #trailing><UBadge :label="filteredMails.length" variant="subtle" /></template>
    <template #right>
      <UTabs v-model="selectedTab" :items="tabItems" :content="false" size="xs" />
    </template>
  </UDashboardNavbar>
  <InboxList v-model="selectedMail" :mails="filteredMails" />
</UDashboardPanel>

<InboxMail v-if="selectedMail" :mail="selectedMail" @close="selectedMail = null" />
<div v-else class="hidden lg:flex flex-1 items-center justify-center">
  <UIcon name="i-lucide-inbox" class="size-32 text-dimmed" />
</div>

<ClientOnly>
  <USlideover v-if="isMobile" v-model:open="isMailPanelOpen">
    <template #content>
      <InboxMail v-if="selectedMail" :mail="selectedMail" @close="selectedMail = null" />
    </template>
  </USlideover>
</ClientOnly>
```

```ts
const isMailPanelOpen = computed({
  get() { return !!selectedMail.value },
  set(value: boolean) { if (!value) selectedMail.value = null }
})
// 필터로 사라진 항목이 선택 상태로 남지 않게 정리
watch(filteredMails, () => {
  if (!filteredMails.value.find(m => m.id === selectedMail.value?.id)) selectedMail.value = null
})
const breakpoints = useBreakpoints(breakpointsTailwind)
const isMobile = breakpoints.smaller('lg')
```

- 목록 패널은 `resizable` + `default-size 25 / min 20 / max 30`이다. 상세 패널은 size 없이 `flex-1`이다.
- 선택 상태는 `ref<Mail | null>`이다. `v-model`로 목록 컴포넌트와 공유한다.
- 비선택 시 빈 상태 일러스트(큰 아이콘 `size-32 text-dimmed`)를 `hidden lg:flex`로 데스크톱에만 보인다.
- 모바일(lg 미만)에서는 상세를 `USlideover`로 띄운다. 데스크톱 상세 패널은 `UDashboardPanel`이라 `lg:` 이상에서만 보인다. `ClientOnly`로 SSR mismatch를 피한다.
- 상세 패널의 Navbar는 `:toggle="false"`에 `#leading`에 닫기(X) 버튼을 둔다. 우측에는 아이콘 버튼 + `UTooltip`, 그리고 `UDropdownMenu`(ellipsis-vertical)를 둔다.
- 상세 패널 내부 구조는 `UDashboardNavbar` → 메타 헤더(`border-b border-default`) → 본문 `flex-1 p-4 sm:p-6 overflow-y-auto` → 하단 고정 입력(`UCard variant="subtle"` + `UTextarea variant="none" autoresize`)이다.

목록 항목 스타일 (선택 강조 패턴):

```vue
<div class="p-4 sm:px-6 text-sm cursor-pointer border-l-2 transition-colors"
  :class="[
    mail.unread ? 'text-highlighted' : 'text-toned',
    selectedMail && selectedMail.id === mail.id
      ? 'border-primary bg-primary/10'
      : 'border-bg hover:border-primary hover:bg-primary/5'
  ]"
  @click="selectedMail = mail">
```

목록 컨테이너는 `overflow-y-auto divide-y divide-default`다. 방향키 이동은 3.4절에 적었다.

### 3.2 UTable 패턴 (customers.vue)

```ts
const UBadge = resolveComponent('UBadge')   // h() 렌더러용은 resolveComponent로 가져온다
const table = useTemplateRef('table')
const columnFilters = ref([{ id: 'email', value: '' }])
const columnVisibility = ref()
const rowSelection = ref({ 1: true })
const pagination = ref({ pageIndex: 0, pageSize: 10 })

const columns: TableColumn<User>[] = [
  { id: 'select',
    header: ({ table }) => h(UCheckbox, {
      'modelValue': table.getIsSomePageRowsSelected() ? 'indeterminate' : table.getIsAllPageRowsSelected(),
      'onUpdate:modelValue': (v: boolean | 'indeterminate') => table.toggleAllPageRowsSelected(!!v),
      'ariaLabel': 'Select all' }),
    cell: ({ row }) => h(UCheckbox, {
      'modelValue': row.getIsSelected(),
      'onUpdate:modelValue': (v: boolean | 'indeterminate') => row.toggleSelected(!!v) }) },
  { accessorKey: 'email',   // 정렬 가능한 헤더 = UButton + column.toggleSorting
    header: ({ column }) => h(UButton, { color: 'neutral', variant: 'ghost', label: 'Email',
      icon: /* getIsSorted() 에 따라 arrow-up-narrow-wide / arrow-down-wide-narrow / arrow-up-down */,
      class: '-mx-2.5', onClick: () => column.toggleSorting(column.getIsSorted() === 'asc') }) },
  { accessorKey: 'status', header: 'Status', filterFn: 'equals',
    cell: ({ row }) => h(UBadge, { class: 'capitalize', variant: 'subtle', color }, () => row.original.status) },
  { id: 'actions',
    cell: ({ row }) => h('div', { class: 'text-right' },
      h(UDropdownMenu, { content: { align: 'end' }, items: getRowItems(row) },
        () => h(UButton, { icon: 'i-lucide-ellipsis-vertical', color: 'neutral', variant: 'ghost', class: 'ml-auto' }))) }
]
```

필터와 컬럼 토글:

```ts
watch(() => statusFilter.value, (newVal) => {
  const col = table.value?.tableApi?.getColumn('status')
  col?.setFilterValue(newVal === 'all' ? undefined : newVal)
})
const email = computed({
  get: () => (table.value?.tableApi?.getColumn('email')?.getFilterValue() as string) || '',
  set: (v: string) => table.value?.tableApi?.getColumn('email')?.setFilterValue(v || undefined)
})
```

```vue
<UTable ref="table"
  v-model:column-filters="columnFilters" v-model:column-visibility="columnVisibility"
  v-model:row-selection="rowSelection" v-model:pagination="pagination"
  :pagination-options="{ getPaginationRowModel: getPaginationRowModel() }"
  class="shrink-0" :data="data" :columns="columns" :loading="status === 'pending'"
  :ui="{
    base: 'table-fixed border-separate border-spacing-0',
    thead: '[&>tr]:bg-elevated/50 [&>tr]:after:content-none',
    tbody: '[&>tr]:last:[&>td]:border-b-0',
    th: 'py-2 first:rounded-l-lg last:rounded-r-lg border-y border-default first:border-l last:border-r',
    td: 'border-b border-default',
    separator: 'h-0' }" />
```

- 페이지네이션은 `getPaginationRowModel`(from `@tanstack/table-core`)을 `pagination-options`로 넘기고, 하단에 `UPagination`을 붙인다. `:default-page`, `:items-per-page`, `:total`, `@update:page="p => tableApi.setPageIndex(p - 1)"` 형태로 연결한다.
- 선택 개수 표시는 `table?.tableApi?.getFilteredSelectedRowModel().rows.length`다. 하단 문구는 "N of M row(s) selected."이고, 선택 시에만 삭제 버튼(`UKbd`로 개수 표시)이 나타난다.
- 상단 툴바: 왼쪽 `UInput icon="i-lucide-search" class="max-w-sm"`(검색), 오른쪽 `USelect`(상태 필터) + "Display" 드롭다운(컬럼 가시성 체크박스, `getCanHide()` 필터, `onUpdateChecked`).
- 컬럼 표시 드롭다운 항목에 `onSelect(e) { e?.preventDefault() }`를 줘서 클릭해도 메뉴가 안 닫히게 한다.
- 이 템플릿의 `ui` 오버라이드(`thead`, `th`, `td`)는 헤더를 둥근 pill 형태로 만드는 스타일이다.

### 3.3 설정 페이지: 중첩 라우트 + 툴바 탭

```vue
<UDashboardPanel id="settings" :ui="{ body: 'lg:py-12' }">
  <template #header>
    <UDashboardNavbar title="Settings"><template #leading><UDashboardSidebarCollapse /></template></UDashboardNavbar>
    <UDashboardToolbar>
      <UNavigationMenu :items="links" highlight class="-mx-1 flex-1" />
    </UDashboardToolbar>
  </template>
  <template #body>
    <div class="flex flex-col gap-4 sm:gap-6 lg:gap-12 w-full lg:max-w-2xl mx-auto"><NuxtPage /></div>
  </template>
</UDashboardPanel>
```

`pages/settings.vue` + `pages/settings/*.vue` 중첩 라우트다. `exact: true`는 `/settings` index 링크 활성화 판정용이다.

### 3.4 단축키

```ts
// composables/useDashboard.ts  (createSharedComposable로 한 번만 등록)
defineShortcuts({
  'g-h': () => router.push('/'),
  'g-i': () => router.push('/inbox'),
  'g-c': () => router.push('/customers'),
  'g-s': () => router.push('/settings'),
  'n': () => isNotificationsSlideoverOpen.value = !isNotificationsSlideoverOpen.value
})
```

```ts
// InboxList.vue : 목록 방향키 탐색
defineShortcuts({
  arrowdown: () => { /* index+1 선택 */ },
  arrowup:   () => { /* index-1 선택 */ }
})
watch(selectedMail, () => { mailsRefs.value[selectedMail.value.id]?.scrollIntoView({ block: 'nearest' }) })
```

```ts
// chat layout
defineShortcuts({ meta_o: () => { navigateTo('/') } })
```

`defineShortcuts` 규칙 (문서 확인):
- 조합은 `_`로(`meta_k`, `ctrl_shift_f`), 시퀀스는 `-`로(`g-d`) 쓴다. 시퀀스 간격 기본 800ms다.
- `meta`는 macOS에서 Cmd, 그 외에서 Ctrl로 자동 변환된다.
- 기본값은 입력창에 포커스가 있으면 동작하지 않는다. `{ handler, usingInput: true | 'inputName' }`로 입력 중에도 허용한다. 예: `escape: { usingInput: true, handler }`, `enter: { usingInput: 'queryInput', handler }`.
- 특수 키는 `escape`, `enter`, `arrowup/down/left/right`, `tab`, `backspace`, `delete`, `space`다.
- 반환값은 해제 함수다. 컴포넌트 단위로 호출하면 언마운트 시 자동 해제된다. 따라서 페이지 전용 단축키(방향키)는 해당 컴포넌트 안에서 정의한다.

`extractShortcuts` (이 템플릿에는 쓰이지 않고 문서에만 있다): 메뉴 아이템에 `kbds: ['meta', 'S']`와 `onSelect`를 정의하면 자동으로 단축키 객체로 변환한다.

```ts
defineShortcuts(extractShortcuts(items))   // items[].kbds + onSelect 에서 추출 (재귀)
```

`UDropdownMenu`, `UNavigationMenu`, `UCommandPalette` 항목이 `kbds`를 표시하므로, 메뉴 정의 하나로 표시와 동작을 동시에 해결하는 패턴이다. chat 템플릿은 `UNavigationMenu`의 `#item-trailing` 슬롯에서 `UKbd`를 hover 시에만 보이게 렌더한다(`opacity-0 group-hover:opacity-100`).

### 3.5 Chat 템플릿 (패널 안에서의 채팅 레이아웃)

- 레이아웃: `UDashboardGroup unit="rem"` + 사이드바(`:menu="{ inset: true }"`, `class="border-r-0 py-4"`), 본문은 카드형 컨테이너로 감싼다.

```vue
<div class="flex-1 flex m-4 lg:ml-0 rounded-lg ring ring-default bg-default/75 shadow-sm min-w-0 overflow-hidden">
  <slot />
</div>
```

- 사이드바 목록은 날짜 그룹 라벨(`type: 'label'`) + 항목으로 만든 `UNavigationMenu`다. 각 항목의 `#chat-trailing` 슬롯에 `UDropdownMenu`(Rename/Delete)를 `translate-x-full group-hover:translate-x-0`로 hover 시 슬라이드 인 한다.
- 페이지 구조: `UDashboardPanel id="chat" :ui="{ body: 'p-0 sm:p-0 overscroll-none scroll-pt-(--ui-header-height)' }"` → `#header`에 `Navbar`(절대 위치 + `backdrop-blur-sm`, `border-b-0`), `#body`에 `UContainer` → `UChatMessages`.
- `UChatMessages should-auto-scroll :messages :status`: 슬롯으로 `#indicator`(로딩), `#files`, `#content="{ message, streaming }"`, `#actions="{ message }"`, `#footer`를 쓴다. 입력창은 `#footer` 안에 넣어서 하단에 붙인다. `:ui="{ footer: 'pt-4 sm:pt-6' }"`.
- `UChatPrompt`: `v-model`, `v-model:files`, `v-model:queue`, `:status`('ready'/'submitted'/'streaming'/'error'), `:error`, `variant="subtle"`, `color="neutral"`, `@submit`, `@send`. 슬롯은 `#files="{ remove }"`, `#footer="{ open }"`다. `UChatPromptSubmit :status @stop @reload`가 전송/중지/재시도 버튼을 겸한다. `UChatAttachment`는 첨부 칩이다.
- 이 chat 템플릿의 `UDashboardSearch`에는 `v-model:open="searchOpen"`으로 외부 버튼(`UNavigationMenu`의 "Search" 항목)에서 열고, `placeholder="Search chats..."`를 준다.
- Chickanban 관점: AI 채팅 패널은 후순위지만, 우측 보조 패널로 붙인다면 `UDashboardPanel`(resizable) 안에서 `UChatMessages`+`UChatPrompt`를 그대로 재사용할 수 있다.

---

## 4. 쇼케이스 관찰

**조사 범위의 한계**: `ui.nuxt.com/showcase`는 카탈로그(이름/URL/스크린샷)만 제공한다. 앱 내부 화면은 로그인 뒤에 있어 소스나 DOM을 볼 수 없었다. 아래는 각 사이트의 공개 랜딩 페이지 텍스트에서 읽은 기능 설명이고, UX 패턴은 이를 바탕으로 한 추정이 섞여 있다.

쇼케이스 목록(일부): Juno.one, Capacities, Pallyy, Brusnika.LMS, Shelve, Ovatu, TickServ, Readyy, Milo Studio, Neleto, Pitchwall, FrameZero, Directus Docs 등. 칸반형 앱은 이 목록에 없다.

| 앱 | 성격 | 읽은 내용 / 시사점 |
|---|---|---|
| Juno.one (juno.one) | 프로젝트 관리 | 모듈형 구성: Dashboards, Issues, Roadmaps, Timesheet, Docs, Testing. 모듈별 권한(View/Edit/Delete/Restore/Archive/Lock)과 Audit log를 내세운다. 이슈 + 시간 기록 + 문서가 한 앱에 있는 구조라서 Chickanban의 "카드 + 작업 로그 + 노트" 조합과 가장 비슷하다. 칸반은 하나의 뷰이고 로드맵, 타임시트가 다른 뷰라는 모듈 분리가 참고할 만하다 |
| Pallyy (pallyy.com) | 소셜 스케줄러 | 개요 화면이 "Upcoming / Needs our work / Waiting on client" 3개 상태 그룹 리스트다(각 그룹 건수 + 7d/30d 범위 토글). 각 행은 제목, 주체, 상태 뱃지, 날짜 한 줄로 밀도가 높다. 우측에 최근 피드백 목록이 있다. 결재 상태(Approved, Awaiting, Changes requested)를 색 뱃지로 구분한다. 칸반 대신 "상태별 그룹 리스트" 개요 화면의 좋은 예다 |
| Capacities (capacities.io) | 노트/지식 관리 | 객체 기반(작업, 프로젝트, 일일 노트 등을 서로 링크), Daily notes, 작업이 노트에 묶여 있다. 업무 일지 + 작업 연결 모델을 참고할 수 있다 |
| Brusnika.LMS / Shelve / Ovatu | 관리형 SaaS 대시보드 | 이 앱들은 랜딩만 확인했고 내부 UI 정보는 얻지 못했다 |

관찰된 공통 UX 패턴(Nuxt UI 대시보드 계열 앱 전반, 위 내용과 템플릿에서 종합):
- 좌측 접이식 사이드바 + 상단 Navbar + 두 번째 줄 Toolbar(필터)의 3단 구조다.
- 한 줄 요약형 행(제목 / 보조 / 상태 뱃지 / 날짜)과 색 뱃지로 상태를 표현한다.
- 상태별 그룹 + 건수 표시, 기간 토글(7d/30d)로 개요를 압축한다.
- 상세는 우측 패널(peek)로 열고, 모바일에서는 전체 화면 slideover로 바꾼다. 이는 inbox 템플릿에서 코드로 확인한 패턴이다.

---

## 5. Chickanban 적용 권고

레이아웃
- `layouts/default.vue`는 dashboard 템플릿 골격을 그대로 쓴다: `UDashboardGroup unit="rem"` > `UDashboardSidebar id="default" collapsible resizable` + `UDashboardSearch` + `<slot/>`. `UDashboardGroup`의 `storage="local"`을 검토한다(단일 사용자 앱이면 cookie 대신 localStorage도 무방하나, SSR 깜빡임을 피하려면 기본 cookie가 유리하다).
- 사이드바 구성: `#header`에 프로젝트/워크스페이스 선택(TeamsMenu 패턴), `#default`에 `UDashboardSearchButton` + `UNavigationMenu`(Board / Log / Calendar / Settings), 하단 고정 메뉴는 `class="mt-auto"`, `#footer`에 UserMenu(컬러모드 + primary/neutral 선택).
- 모든 페이지 루트는 `UDashboardPanel id="..."`로 하고 `#header`에 `UDashboardNavbar`(+`#leading`의 `UDashboardSidebarCollapse`), 그 아래 `UDashboardToolbar`에 필터/뷰 전환을 둔다.
- 칸반 보드 본문은 가로 스크롤이 필요하므로 `#body`의 기본 세로 스크롤 패딩이 방해된다. `:ui="{ body: 'overflow-x-auto' }"`로 덮어쓰거나, `#default` 슬롯에 직접 `flex gap-4 overflow-x-auto h-full`을 쓴다.

카드 상세 (peek)
- inbox 패턴을 그대로 쓴다: 보드 패널 + 우측 상세 `UDashboardPanel`(`v-if="selectedCard"`) + 모바일은 `USlideover`(`useBreakpoints(breakpointsTailwind).smaller('lg')`, `ClientOnly`). 선택 상태는 `ref<Card | null>`을 쓰고 `computed get/set`으로 slideover의 `v-model:open`에 연결한다.
- 필터 등으로 카드가 사라지면 선택을 해제하는 `watch`를 같이 넣는다. 닫기 버튼은 상세 Navbar의 `#leading`(`:toggle="false"`)에 둔다.
- 라우트와 연동하려면 `?card=ID` 쿼리 또는 `/board/[id]` 중첩 라우트로 URL에 선택 상태를 올리면 새로고침과 공유(링크)에 유리하다. 템플릿은 로컬 `ref`만 쓴다.

작업 일지 / 노트 에디터
- 본문은 `UEditor v-model="md" content-type="markdown"`을 쓰고 `v-slot="{ editor }"`에 `UEditorToolbar`(`layout="bubble"` + 상단 `fixed`)를 붙인다. 툴바 항목은 `kind`(`heading`, `mark`, `bulletList`, `orderedList`, `blockquote`, `codeBlock`)로 구성한다. 문서의 `EditorToolbarItem[][]` 그룹 구조를 복사한다.
- 슬래시 명령이 필요하면 `UEditorSuggestionMenu`를 추가한다. 불필요한 `image`, `mention`은 `:image="false"`, `:mention="false"`로 끈다. DB에는 markdown 문자열로 저장해 호환성을 유지한다.
- 편집기는 클라이언트 전용이므로 `ClientOnly`로 감싸는 것이 안전하다(상세 패널 SSR 대비).

날짜 / 선택 입력
- 마감일은 `UInputDate`(+`UPopover` 안의 `UCalendar`) 조합이고 값은 `CalendarDate`다. 저장은 ISO 문자열(`date.toString()`)로 하고 `getLocalTimeZone()`으로 변환한다. `UApp :locale="ko"`로 한국어화한다. 기간 필터는 `HomeDateRangePicker`(프리셋 버튼 + `UCalendar range :number-of-months="2"`)를 복사해 쓴다.
- 상태/우선순위/라벨 선택은 `USelectMenu`(`value-key="id"`, label과 icon/chip 포함). 라벨 다중 선택은 `multiple`이다. 필터 바의 단순 선택은 `USelect`다.

테이블 / 목록 뷰
- 로그/전체 목록 뷰는 customers.vue 구조를 쓴다: `UInput`(검색) + `USelect`(상태 필터) + 컬럼 표시 드롭다운 + `UTable`(`ref="table"`, `columns` + `h()` + `resolveComponent`) + `UPagination`. 행 클릭으로 상세를 열려면 `@select="(e, row) => ..."`를 쓴다.
- 상태 뱃지는 `UBadge variant="subtle" :color`로 한다. 일괄 삭제는 선택 행이 있을 때만 버튼을 노출한다(`UKbd`에 개수).
- 목록 밀도: inbox 목록처럼 `divide-y divide-default` + `p-4 text-sm` + 선택 시 `border-l-2 border-primary bg-primary/10`. 밀도 옵션(compact/comfortable)은 패딩 클래스(`py-2`/`py-4`)를 토글하는 방식으로 직접 만든다. 템플릿에는 없다.

단축키 / 검색
- `useDashboard` 같은 `createSharedComposable` 컴포저블에서 전역 단축키를 한 번만 등록한다(`g-b` 보드, `g-l` 로그, `n` 새 카드, `meta_k` 검색은 기본 제공). 새 카드 단축키를 쓰려면 `usingInput` 기본값(입력 중 비활성) 덕분에 입력창 안에서 충돌이 없다.
- 목록과 보드 카드에서 `arrowup/arrowdown`(+ `scrollIntoView({ block: 'nearest' })`), `escape`로 상세 닫기, `enter`로 열기를 정의한다. 컴포넌트 안에서 `defineShortcuts`를 호출해 언마운트 시 해제되게 한다.
- 메뉴 항목에 `kbds`를 달고 `defineShortcuts(extractShortcuts(items))`로 표시와 동작을 한 곳에서 관리한다. 툴팁은 `UTooltip :kbds`로 알려준다.
- `UDashboardSearch`의 groups에 "이동"(라우트 링크)과 "카드"(DB 검색 결과, `onSelect`로 상세 열기), "명령"(새 카드 등) 그룹을 둔다. 서버 검색은 `v-model:search-term`을 쓰고 `:fuse`로 클라이언트 필터를 끈다(문서 확인 필요: fuse 옵션 중 `resultLimit`만 확인했다).

테마
- `app.config.ts`에 `ui.colors.primary/neutral`을 지정하고, `main.css`는 `@import "tailwindcss" theme(static); @import "@nuxt/ui";`로 시작한다. 커스텀 폰트는 `@theme static`에 `--font-sans`로 지정한다.
- UserMenu의 테마 선택기를 가져온다. 단 선택값을 localStorage에 저장하고 앱 시작 시 `appConfig.ui.colors`에 복원하는 부분은 직접 구현해야 한다.
- 시맨틱 색 토큰(`text-muted`, `bg-elevated`, `border-default`)만 쓰고, 팔레트 직접 사용을 막는 ESLint 룰(`no-palette-colors`)을 켠다.

토스트 / 확인
- 저장/삭제 결과는 `useToast().add({ title, description, icon, color: 'success' })`로 알린다. 삭제 취소(Undo)는 `actions`에 `onClick`을 둔 토스트로 구현한다. 파괴적 동작은 `CustomersDeleteModal`처럼 확인 모달(`UModal`)을 거친다.
- 폼은 `UForm :schema(zod) :state` + `UFormField name`을 쓴다. 신규 카드 모달은 `UModal v-model:open` + 트리거 버튼 슬롯 구조다.

피해야 할 점 / 주의
- `resizable` 패널과 사이드바는 루트가 단일 요소가 아니다. 페이지 트랜지션(`pageTransition`)을 쓸 거면 래퍼 div가 필요하다.
- `UDashboardPanel` 기본 `min-h-svh`와 `UDashboardGroup`의 `fixed inset-0`를 고려해서 별도 전체 높이 컨테이너를 만들지 않는다.
- 드래그 앤 드롭 칸반은 Nuxt UI에 컴포넌트가 없다. dashboard, chat 템플릿에도 없으므로 `vuedraggable`(SortableJS) 또는 `@vueuse/integrations`의 `useSortable`을 별도로 쓴다. 이 부분은 이번 조사 범위 밖이므로 따로 검증이 필요하다.
