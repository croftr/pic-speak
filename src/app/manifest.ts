import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
    return {
        id: '/',
        name: 'My Voice Board',
        short_name: 'Voice Board',
        description:
            'Create personalized AAC picture communication boards with custom photos and familiar voices for families, caregivers, and therapists.',
        // Launch at '/' so first-time users (and Play Store reviewers) see the
        // welcoming home screen and can try a board immediately, while signed-in
        // users get the quick launcher. '/' is also precached on SW install.
        start_url: '/',
        scope: '/',
        lang: 'en',
        dir: 'ltr',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f8fafc',
        theme_color: '#7C63F4',
        categories: ['education', 'medical', 'utilities'],
        icons: [
            {
                src: '/icons/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any',
            },
            {
                src: '/icons/icon-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any',
            },
            {
                src: '/icons/icon-512-maskable.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
            },
        ],
        shortcuts: [
            {
                name: 'My Boards',
                short_name: 'My Boards',
                url: '/my-boards',
                icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
                name: 'Explore Public Boards',
                short_name: 'Explore',
                url: '/public-boards',
                icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
            },
        ],
    };
}
