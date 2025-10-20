import { clientsClaim, skipWaiting } from 'workbox-core';
import { registerRoute } from 'workbox-routing';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { precacheAndRoute } from 'workbox-precaching';
import { HTTPMethod } from 'workbox-routing/utils/constants';

const SOURCE_ORIGIN = self.location.origin;
const TARGET_ORIGIN = 'https://vinomic.eu20.hcs.cloud.sap';

const logPlugin = {
    cachedResponseWillBeUsed: async ({ cacheName, request, cachedResponse }: any) => {
        if (cachedResponse) {
            console.log(`✅ [${cacheName}] HIT → ${request.url}`);
        } else {
            console.log(`❌ [${cacheName}] MISS → ${request.url}`);
        }
        return cachedResponse;
    },
    cacheDidUpdate: async ({ cacheName, request }) => {
        console.log(`♻️ [${cacheName}] UPDATED → ${request.url}`);
    },
};

const normalizeCacheKeyPlugin = {
    cacheKeyWillBeUsed: async ({ request }) => {
        const url = new URL(request.url);

        // 1. Querystrings entfernen
        url.search = '';

        // 2. Nur den "stabilen" Teil der URL zurückgeben
        return url.toString();
    },
};

const rewritePlugin = {
    requestWillFetch: async ({ request }) => {
        let rewrittenUrl = request.url.replace(/^https:\/\/[^/]+/, TARGET_ORIGIN);

        if (rewrittenUrl.includes('/services/connection/Systems.xsjs')) {
            rewrittenUrl = rewrittenUrl.replace('/services/connection/Systems.xsjs', '/sap/fpa/services/connection/Systems.xsjs');
        }

        console.log('🔀 Rewrite →', request.url, '➡️', rewrittenUrl);

        const newRequest = new Request(rewrittenUrl, {
            integrity: request.integrity,
            keepalive: request.keepalive,
            method: request.method,
            headers: request.headers,
            body: request.body,
            mode: request.mode,
            cache: request.cache,
            redirect: request.redirect,
            referrer: request.referrer,
            referrerPolicy: request.referrerPolicy,
            signal: request.signal,
            // credentials: request.credentials,
            credentials: 'include',
            // @ts-expect-error: duplex ist noch nicht im TS-Typ enthalten
            duplex: request.duplex,
        });

        return newRequest;
    },
};

//--- SW Lifecycle Management ---

skipWaiting();
clientsClaim();

// @ts-expect-error
precacheAndRoute(self.__WB_MANIFEST || []);

['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'HEAD'].forEach((method: HTTPMethod) => {
    registerRoute(
        ({ url }) => url.origin === SOURCE_ORIGIN,
        new CacheFirst({
            cacheName: 'sap-cache',
            plugins: [
                rewritePlugin,
                logPlugin,
                new CacheableResponsePlugin({
                    statuses: [0, 200],
                }),
                new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 }),
            ],
        }),
        method,
    );
});

registerRoute(
    /^https:\/\/sapui5\.hana\.ondemand\.com\/.*\.(?:js|css|properties|json)$/,
    new CacheFirst({
        cacheName: 'sapui5-cache',
        plugins: [
            logPlugin,
            new CacheableResponsePlugin({
                statuses: [0, 200],
            }),
            new ExpirationPlugin({
                maxEntries: 50,
                maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
            }),
        ],
    }),
);

registerRoute(
    /^https:\/\/assets\.sapanalytics\.cloud\/.*\.(?:js|css|properties|json)$/,
    new CacheFirst({
        cacheName: 'sac-assets-cache',
        plugins: [
            logPlugin,
            new CacheableResponsePlugin({
                statuses: [0, 200],
            }),
            new ExpirationPlugin({
                maxEntries: 50,
                maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
            }),
        ],
    }),
);

registerRoute(
    ({ url }) => url.pathname.startsWith('/sap/fpa/services/rest/epm/webfonts'),
    new CacheFirst({
        cacheName: 'sap-webfonts-cache',
        plugins: [
            normalizeCacheKeyPlugin,
            logPlugin,
            new CacheableResponsePlugin({
                statuses: [0, 200],
            }),
            new ExpirationPlugin({
                maxEntries: 50,
                maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
            }),
        ],
    }),
);
