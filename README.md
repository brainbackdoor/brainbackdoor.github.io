# brainbackdoor.github.io

개인 기술 블로그. Astro + React + Tailwind CSS 4, GitHub Pages 배포.

## 개발

```bash
pnpm install
pnpm dev      # http://localhost:4321
pnpm build    # dist/ 생성
pnpm check    # 타입체크
```

## 구조

```
src/
  styles/global.css     디자인 토큰 (@theme) — 색·타이포 단일 출처
  layouts/              페이지 셸
  components/           재사용 UI
  data/                 페이지별 콘텐츠 데이터
  content/posts/{ko,en} 글 (MDX)
  pages/                라우트
```

홈·기술·일상·글 목록·검색·교육·[소개](src/pages/about.astro)는 [IndexLayout](src/layouts/IndexLayout.astro)과 [목록 스타일](src/styles/index-pages.css)을 쓴다. 홈에는 공개 한국어 글의 제목과 날짜를 발행 연도별 최신순으로 표시한다. 새 글은 같은 규칙으로 추가된다. 라이프 글은 직접 주소로 열 수 있고 일반 글 목록·검색·RSS·사이트맵에서는 숨긴다.

소개는 [전용 스타일](src/styles/about.css)로 프로필과 목차, 이력을 배치한다. 한국어와 영어 글 상세는 [PostArticle](src/components/PostArticle.astro)에서 IndexLayout을 사용한다. 라이프도 같은 지면을 사용하며 일반 탐색에서 제외한다. 목록의 디자인을 변경할 때 이들 지면의 서체·레이아웃·사진·도해·탐색 동작을 보존한다.

기존 글을 고치거나 새 글을 쓸 때는 [페이지 작성 규칙](docs/page-authoring.md)에서 원본 자료 보존, 소개 중복, 인용과 도해, 화면 검수 절차를 확인한다.

## 배포

`main`에 push하면 GitHub Actions가 빌드 후 Pages에 배포한다.
최초 1회 저장소 설정에서 **Settings → Pages → Source를 "GitHub Actions"로**
바꿔야 한다.

## 설계 문서

- [기존 블로그 전체 콘텐츠 이전](docs/content-migration.md) — 이전 대상, 원문 검수 결과, 배포와 도메인 전환 상태
- [본문 애니메이션 도해 작성 가이드](docs/animated-figures.md) — 공통 스타일, 시간·재생 규칙, 새 에셋 작성 템플릿과 검수 기준
- [기존 설계 문서](docs/superpowers/specs/)

## 주의

TypeScript는 6.x에 고정되어 있다. TS 7은 `astro check`가 쓰는 API를 아직
노출하지 않아 타입체크가 깨진다.
