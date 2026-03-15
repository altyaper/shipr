FROM artprod.dev.bloomberg.com/ds/playwright:1.52

ENV HTTP_PROXY=http://proxy.bloomberg.com:81 \
    HTTPS_PROXY=http://proxy.bloomberg.com:81 \
    http_proxy=http://proxy.bloomberg.com:81 \
    https_proxy=http://proxy.bloomberg.com:81 \
    NO_PROXY=.bloomberg.com,10.0.0.0/8,100.0.0.0/8 \
    no_proxy=.bloomberg.com,10.0.0.0/8,100.0.0.0/8

RUN npx playwright install

WORKDIR /app
RUN npm init -y && npm install @playwright/test

COPY playwright.config.ts /app/playwright.config.ts
