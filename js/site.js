// Comportements communs à TOUTES les pages ArrowBAZ
// Ordre de chargement : js/layout.js, js/i18n.js, js/site.js, puis le script de la page.
//
// Automatique sur chaque page :
//   - menu mobile (le bouton Français / English est géré par js/i18n.js)
//   - bandeaux rouges (.band) qui s'élargissent au scroll + étoiles (.star-badge) qui tournent
//   - pointeur personnalisé
//   - scroll fluide (molette, clavier, liens d'ancre)
//   - bouton retour en haut

(() => {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;


    /* ---------------------------------------------
       1. Menu mobile
       --------------------------------------------- */
    const header = document.querySelector('.site-header');
    const burger = document.getElementById('burger');

    if (header && burger) {
        const setOpen = open => {
            header.classList.toggle('nav-open', open);
            burger.setAttribute('aria-expanded', String(open));
        };

        burger.addEventListener('click', () => setOpen(!header.classList.contains('nav-open')));
        header.querySelectorAll('.site-nav a').forEach(a => a.addEventListener('click', () => setOpen(false)));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
    }


    /* ---------------------------------------------
       2. Effets au scroll : encarts rouges -> bandeaux, étoiles qui tournent
       --------------------------------------------- */
    if (!reduceMotion) {
        const cards = document.querySelectorAll('.band');
        const stars = document.querySelectorAll('.star-badge svg');

        const DEG_PER_PX = 0.22;   // ← vitesse de rotation des étoiles (° par pixel scrollé)
        const FOLLOW = 0.12;       // ← inertie de la rotation (0.05 = très douce, 0.3 = nerveuse)
        // Le bandeau s'élargit quand le haut de l'encart monte dans l'écran.
        // Valeurs = fraction de la hauteur de l'écran depuis le HAUT (0 = haut, 1 = bas).
        const GROW_START = 0.62;  // ← début de l'élargissement
        const GROW_END = 0.35;    // ← bandeau complet

        const clamp01 = v => Math.min(1, Math.max(0, v));
        let rotation = window.scrollY * DEG_PER_PX;
        let frame = null;

        const updateCards = () => {
            const vh = window.innerHeight;
            const atBottom = vh + window.scrollY >= document.documentElement.scrollHeight - 4;

            cards.forEach(card => {
                const top = card.getBoundingClientRect().top;
                let p = clamp01((vh * GROW_START - top) / (vh * (GROW_START - GROW_END)));
                if (atBottom && top < vh * 0.9) p = 1; // fin de page : le dernier encart finit toujours en bandeau
                card.style.setProperty('--p', p.toFixed(3));
            });
        };

        const tick = () => {
            updateCards();

            // la rotation rattrape doucement le scroll
            const target = window.scrollY * DEG_PER_PX;
            rotation += (target - rotation) * FOLLOW;
            const settled = Math.abs(target - rotation) < 0.05;
            if (settled) rotation = target;
            stars.forEach(star => { star.style.transform = 'rotate(' + rotation.toFixed(2) + 'deg)'; });

            frame = settled ? null : requestAnimationFrame(tick);
        };

        const schedule = () => { if (frame === null) frame = requestAnimationFrame(tick); };

        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        tick();
    }


    /* ---------------------------------------------
       3. Pointeur personnalisé (taille plafonnée + transition fluide)
       --------------------------------------------- */
    const cursor = document.getElementById('cursor');
    const mouseDevice = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (cursor && mouseDevice) {
        const imgDefault = cursor.querySelector('.cursor__img--default');
        const imgLink = cursor.querySelector('.cursor__img--link');

        // Diagnostic : ouvrez la page avec #cursor-debug à la fin de l'adresse
        if (window.location.hash === '#cursor-debug') {
            document.documentElement.classList.add('cursor-debug');
            [imgDefault, imgLink].forEach(img => img.addEventListener('load', () =>
                console.info('[pointeur]', img.getAttribute('src'), 'chargé -', img.naturalWidth + 'x' + img.naturalHeight + ' px')));
        }

        // Vérifie qu'un fichier image existe vraiment (fonctionne aussi pour les SVG)
        const probe = src => new Promise(resolve => {
            const test = new Image();
            test.onload = () => resolve(true);
            test.onerror = () => resolve(false);
            test.src = src;
        });

        const enableCursor = () => {
            const CURSOR_FOLLOW = 0.32; // ← douceur du pointeur (0.1 = très traînant, 1 = aucun lissage)

            let targetX = 0;
            let targetY = 0;
            let x = 0;
            let y = 0;
            let visible = false;
            let frameId = null;
            let last = 0;

            const render = now => {
                const dt = Math.min(64, now - last || 16.7);
                last = now;
                const k = 1 - Math.pow(1 - CURSOR_FOLLOW, dt / 16.67); // même ressenti à 60 ou 144 Hz

                x += (targetX - x) * k;
                y += (targetY - y) * k;

                const settled = Math.abs(targetX - x) < 0.1 && Math.abs(targetY - y) < 0.1;
                if (settled) { x = targetX; y = targetY; }

                cursor.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
                frameId = settled ? null : requestAnimationFrame(render);
            };

            window.addEventListener('pointermove', e => {
                if (e.pointerType === 'touch') return;
                targetX = e.clientX;
                targetY = e.clientY;

                if (!visible) {
                    visible = true;
                    x = targetX; // première apparition : pas de glissade depuis le coin
                    y = targetY;
                    cursor.classList.add('is-visible');
                    // le pointeur du navigateur n'est masqué qu'une fois le nôtre réellement actif
                    document.documentElement.classList.add('has-custom-cursor');
                }

                const overLink = e.target instanceof Element &&
                    !!e.target.closest('a, button, [role="button"], summary, label');
                cursor.classList.toggle('is-link', overLink);

                if (frameId === null) {
                    last = performance.now();
                    frameId = requestAnimationFrame(render);
                }
            }, { passive: true });

            // La souris quitte la fenêtre : on masque le pointeur
            document.documentElement.addEventListener('mouseleave', () => {
                visible = false;
                cursor.classList.remove('is-visible');
            });
        };

        Promise.all([
            probe(imgDefault.getAttribute('src')),
            probe(imgLink.getAttribute('src'))
        ]).then(([hasDefault, hasLink]) => {
            if (!hasDefault) return;                         // pas d'image : pointeur du navigateur
            if (!hasLink) imgLink.src = imgDefault.src;      // un seul pointeur fourni : on le réutilise
            enableCursor();
        });
    }


    /* ---------------------------------------------
       4. Scroll fluide (inertie légère)
       La molette, le clavier et les liens d'ancre glissent doucement.
       Tactile, barre de défilement, recherche de la page, zoom : inchangés.
       --------------------------------------------- */
    const smoothScroll = (() => {
        if (reduceMotion) return null;

        const SMOOTH = 0.12;           // ← douceur (0.06 = très doux et lent, 0.3 = presque instantané)
        const WHEEL_MULTIPLIER = 1;    // ← 1 = distance normale par cran de molette
        const html = document.documentElement;

        html.style.scrollBehavior = 'auto'; // sinon le "scroll-behavior: smooth" du CSS se superpose

        let current = window.scrollY;
        let target = current;
        let frameId = null;
        let last = 0;

        const maxScroll = () => Math.max(0, html.scrollHeight - window.innerHeight);
        const clampY = y => Math.min(maxScroll(), Math.max(0, y));

        const step = now => {
            const dt = Math.min(64, now - last || 16.7);
            last = now;
            const k = 1 - Math.pow(1 - SMOOTH, dt / 16.67);

            current += (target - current) * k;
            if (Math.abs(target - current) < 0.4) current = target;

            window.scrollTo(0, current);
            frameId = current === target ? null : requestAnimationFrame(step);
        };

        const run = () => {
            if (frameId === null) {
                last = performance.now();
                frameId = requestAnimationFrame(step);
            }
        };

        const to = y => {
            if (frameId === null) current = target = window.scrollY; // repart de la position réelle
            target = clampY(y);
            run();
        };

        const by = dy => to((frameId === null ? window.scrollY : target) + dy);

        // Défilement venu d'ailleurs (barre de défilement, Tab, recherche...) : on se resynchronise
        window.addEventListener('scroll', () => {
            if (Math.abs(window.scrollY - current) > 2) current = target = window.scrollY;
        }, { passive: true });

        // Molette / trackpad
        window.addEventListener('wheel', e => {
            if (e.ctrlKey || e.defaultPrevented) return;                      // zoom du navigateur
            if (html.classList.contains('lightbox-open')) return;             // photo agrandie : on ne touche à rien
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;              // défilement horizontal
            if (e.target instanceof Element && e.target.closest('textarea, select, [data-native-scroll]')) return;

            e.preventDefault();
            let dy = e.deltaY;
            if (e.deltaMode === 1) dy *= 16;                                  // lignes -> pixels
            else if (e.deltaMode === 2) dy *= window.innerHeight;             // pages -> pixels
            by(dy * WHEEL_MULTIPLIER);
        }, { passive: false });

        // Clavier : flèches, Page haut/bas, Espace, Début/Fin (sauf dans un champ de saisie)
        window.addEventListener('keydown', e => {
            if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
            if (html.classList.contains('lightbox-open')) return;
            const el = e.target instanceof Element ? e.target : null;
            if (el && el.closest('input, textarea, select, video, audio, [contenteditable="true"]')) return;

            const page = window.innerHeight * 0.9;
            switch (e.key) {
                case 'ArrowDown': by(60); break;
                case 'ArrowUp': by(-60); break;
                case 'PageDown': by(page); break;
                case 'PageUp': by(-page); break;
                case 'Home': to(0); break;
                case 'End': to(maxScroll()); break;
                case ' ':
                    if (el && el.closest('button, a, summary, [role="button"]')) return; // Espace = activer
                    by(e.shiftKey ? -page : page);
                    break;
                default: return;
            }
            e.preventDefault();
        });

        // Liens d'ancre (#about, #contact...) : même glissement doux
        document.addEventListener('click', e => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const link = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
            if (!link) return;

            const id = decodeURIComponent(link.getAttribute('href').slice(1));
            const section = id ? document.getElementById(id) : null;
            if (!section) return;

            e.preventDefault();
            const offset = parseFloat(getComputedStyle(html).scrollPaddingTop) || 0; // hauteur du header
            to(section.getBoundingClientRect().top + window.scrollY - offset);
            history.pushState(null, '', '#' + id);
        });

        return { to };
    })();


    /* ---------------------------------------------
       5. Bouton retour en haut
       --------------------------------------------- */
    const topBtn = document.getElementById('scroll-top');

    if (topBtn) {
        const toggleTop = () => topBtn.classList.toggle('visible', window.scrollY > 300);
        window.addEventListener('scroll', toggleTop, { passive: true });
        topBtn.addEventListener('click', () => {
            if (smoothScroll) smoothScroll.to(0);
            else window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        toggleTop();
    }
})();
