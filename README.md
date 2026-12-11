# NIRVANA 사찰 운영자 프론트엔드

## 로컬 실행

Node.js 24.22.3 이상 25 미만과 pnpm 12.21.0을 사용합니다.

```sh
pnpm run check:toolchain
pnpm install --frozen-lockfile
pnpm dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)을 엽니다.

## 검사

```sh
pnpm lint
pnpm typecheck
pnpm build
```
