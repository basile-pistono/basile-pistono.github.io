// Traduction du site (Français <-> English) - commun à TOUTES les pages
// Ordre de chargement : js/layout.js, puis js/i18n.js, puis js/site.js, puis le script de la page.
//
// PRINCIPE
//   - Le français reste écrit dans les pages HTML (c'est la version d'origine).
//   - Pour qu'un texte soit traduisible, on ajoute  data-i18n="clé"  sur sa balise,
//     et on écrit sa version anglaise dans le dictionnaire EN ci-dessous, avec la même clé.
//   - Pour traduire le nom d'un attribut aria-label : data-i18n-aria="clé".
//   - Le bouton Français / English du header bascule entre les deux et mémorise le choix.
//   - Le changement de langue est animé : fondu en cascade (réglages ANIM juste en dessous).
//
// !!! LA TRADUCTION ANGLAISE CI-DESSOUS EST PROVISOIRE : relisez et retouchez à votre guise. !!!

(() => {
    'use strict';

    /* =====================================================
       ANIMATION DU CHANGEMENT DE LANGUE (réglages en millisecondes)
       Les textes visibles s'estompent, changent, puis réapparaissent,
       en cascade de haut en bas de la page. Mettez tout à 0 pour supprimer l'effet.
       ===================================================== */
    const ANIM = {
        out: 160,       // durée du fondu de sortie (ancien texte)
        in: 260,        // durée du fondu d'entrée (nouveau texte)
        stagger: 25,    // décalage entre deux textes successifs (effet de vague)
        maxDelay: 250   // décalage maximal, pour que l'ensemble reste rapide
    };

    /* =====================================================
       DICTIONNAIRE ANGLAIS (à retoucher)
       ===================================================== */
    const EN = {
        // ---- Header, accessibilité ----
        'nav.projects': 'My projects',
        'nav.services': 'My services',
        'nav.about': 'About me',
        'nav.contact': 'Contact',
        'aria.nav': 'Main navigation',
        'aria.home': 'BAZ - home',
        'aria.lang': 'Change language',
        'aria.top': 'Back to top',
        'sound.on': 'Turn sound on',
        'sound.off': 'Turn sound off',

        // ---- Accueil : titre ----
        'home.hello': 'Hello, I\'m <span class="intro-name">Basile</span>,',
        'home.next': 'your next',

        // ---- Accueil : bandeau services ----
        'home.band.title': '*flash* Here\'s what I offer!',
        'home.band.text': 'I\'ll keep it short: this is the place to be if you\'re looking for someone to create your art direction or roll it out. A social media pro, I offer visuals crafted with boldness and originality, designed, filmed, edited or animated, always with a unique vision. Feel free to take a closer look ;)',
        'home.band.button': 'Discover my services',

        // ---- Accueil : projets ----
        'home.works.title': 'Something concrete? Here you go:',
        'home.works.button': 'See all my projects',
        'home.works.note': 'For the curious!',

        // ---- Accueil : qui suis-je ----
        'about.title': 'Who am I?',
        'about.cv': 'My CV',
        'about.p1': 'Yo! I\'m <strong>Basile Pistono</strong> (<strong>ArrowBAZ</strong> to friends).',
        'about.p2': 'For over 10 years I\'ve been immersed in <strong>electronic music</strong>, and I got into <strong>computer-based music production (DAW)</strong>.',
        'about.p3': 'Alongside that, I\'ve always loved capturing the moment through <strong>photography</strong> or <strong>video editing</strong>.',
        'about.p4': 'I also quickly developed a passion for <strong>graphic design</strong> (starting with album covers) before moving into <strong>motion design</strong>.',
        'about.p5': 'I turned pro through studies in <strong>multimedia (BUT MMI)</strong> as a work-study student at <strong>Camby</strong>, and I deepened my skills working on varied projects: events, artists, festivals.',
        'about.p6': 'In short, a <strong>huge fan of digital creation</strong> who can\'t wait to meet you ;)',

        // ---- Bandeau contact + footer (toutes les pages) ----
        'contact.title': 'An idea? A project?',
        'contact.text': 'I\'m probably the right person for the job :)<br>Feel free to get in touch to talk, I\'m flexible and usually easy to work with!<br>Always happy to listen and get to know you, because relationships are often at the heart of a project!',
        'contact.button': 'Contact me!',
        'footer.home': 'Home',
        'footer.projects': 'All my projects',
        'footer.copy': '© 2026 Basile Pistono · All rights reserved',

        // ---- Page Mes projets ----
        'projets.meta.title': 'My projects - ArrowBAZ',
        'projets.title': 'My projects',
        'filter.all': 'All',
        'filter.graphic': 'Graphic design',
        'filter.motion': 'Motion Design · VFX',
        'filter.video': 'Video',
        'filter.photo': 'Photo',
        'filter.music': 'Music/sound',

        // Libellés de catégories affichés sous chaque projet (clé = "cat." + catégorie du projet)
        'cat.video': 'Video',
        'cat.graphic-design': 'Graphic design',
        'cat.motion-design': 'Motion design · VFX',
        'cat.photo': 'Photo',
        'cat.music': 'Music/sound',
        'cat.3d': '3D',

        // ---- Page d'un projet (les textes du projet lui-même viennent du CMS) ----
        'projet.role': 'Role',
        'projet.year': 'Year',
        'projet.software': 'Software',
        'projet.hardware': 'Hardware',
        'projet.tech': 'Technical info',
        'projet.credits': 'Credits',
        'projet.production': 'See the production',
        'projet.video': 'Watch the video',
        'projet.gallery': 'Photo gallery',
        'projet.prev': 'Previous project',
        'projet.next': 'Next project',
        'projet.others': 'Other projects',
        'projet.notfound.title': 'Project not found',
        'projet.notfound.text': 'This project doesn\'t exist or is no longer online.',
        'projet.back': 'See all projects',
        'lightbox.open': 'Enlarge photo',

        // ---- Page Mes services ----
        'services.meta.title': 'My services - ArrowBAZ',
        'services.title': 'My services',
        'services.sub': 'Art direction · Graphic design · Video/Editing · Motion design · VFX · Photography',
        'services.more': 'See more projects',
        'services.contact': 'Contact me',

        'services.graphic.title': 'Graphic design',
        'services.graphic.tags': 'Art direction · Album covers · posters · flyers · social media',
        'services.graphic.text': 'Highly versatile, I\'ve already worked on plenty of projects (festivals, bands, cinema, public institutions, concert halls...). I\'m flexible, so don\'t hesitate to tell me about your projects!',

        'services.video.title': 'Video/Editing',
        'services.video.tags': 'Aftermovies · Interviews · Social media content · Sound design',
        'services.video.text': 'I\'ve already done several interviews and aftermovies, whether for bands or for more "corporate" events. Don\'t hesitate to contact me to talk about your project!',

        'services.motion.title': 'Motion design, creative video technique',
        'services.motion.tags': 'Art direction · Social media visuals · Explainer content · Motion design illustration · Music videos · VFX · SFX',

        'services.photo.title': 'Photography',
        'services.photo.tags': 'Art direction · Social media · Events · Portrait'
    };

    /* =====================================================
       MÉCANIQUE (rien à modifier ci-dessous)
       ===================================================== */
    const STORAGE_KEY = 'arrowbaz-lang';
    const EVENT_NAME = 'arrowbaz:languagechange';
    const warned = new Set();
    const running = new Set(); // animations en cours (pour pouvoir les interrompre)

    let lang = 'fr';
    try { if (localStorage.getItem(STORAGE_KEY) === 'en') lang = 'en'; } catch (e) { /* stockage indisponible */ }

    // Met un élément dans la langue courante
    const applyText = el => {
        if (el.dataset.i18nFr === undefined) el.dataset.i18nFr = el.innerHTML; // mémorise le français d'origine

        const key = el.dataset.i18n;
        let html = el.dataset.i18nFr;

        if (lang === 'en') {
            if (key in EN) html = EN[key];
            else if (!warned.has(key)) { warned.add(key); console.warn('[i18n] traduction manquante :', key); }
        }
        if (el.innerHTML !== html) el.innerHTML = html;
    };

    // Ce qui ne se voit pas : attribut lang, libellés accessibles, bouton Français / English
    const applyAttributes = () => {
        document.documentElement.lang = lang;

        document.querySelectorAll('[data-i18n-aria]').forEach(el => {
            if (el.dataset.i18nAriaFr === undefined) el.dataset.i18nAriaFr = el.getAttribute('aria-label') || '';
            const key = el.dataset.i18nAria;
            el.setAttribute('aria-label', lang === 'en' && key in EN ? EN[key] : el.dataset.i18nAriaFr);
        });

        const toggle = document.getElementById('lang-toggle');
        if (toggle) {
            toggle.classList.toggle('is-en', lang === 'en'); // l'animation de la pastille est en CSS
            toggle.setAttribute('aria-pressed', String(lang === 'en'));
        }
    };

    const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // Texte réellement visible à l'écran ? (sinon inutile de l'animer)
    const rectOf = el => el.getBoundingClientRect();
    const isOnScreen = r => r.width > 0 && r.height > 0 && r.bottom > -40 && r.top < window.innerHeight + 40;

    const BLUR = '3px';

    // Fondu sortant -> changement du texte -> fondu entrant, en cascade de haut en bas
    const swapWithFade = items => {
        items.sort((a, b) => (a.rect.top - b.rect.top) || (a.rect.left - b.rect.left));

        items.forEach(({ el }, i) => {
            const delay = Math.min(i * ANIM.stagger, ANIM.maxDelay);

            const out = el.animate(
                [{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(' + BLUR + ')' }],
                { duration: ANIM.out, delay, easing: 'ease-in', fill: 'forwards' }
            );
            running.add(out);

            out.onfinish = () => {
                applyText(el);

                const back = el.animate(
                    [{ opacity: 0, filter: 'blur(' + BLUR + ')' }, { opacity: 1, filter: 'blur(0px)' }],
                    { duration: ANIM.in, easing: 'ease-out' }
                );
                running.add(back);
                back.onfinish = () => running.delete(back);

                out.cancel();          // libère l'état "invisible" maintenu par le fondu sortant
                running.delete(out);
            };
        });
    };

    const setLang = next => {
        if (next === lang) return;
        lang = next;
        try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* stockage indisponible */ }

        // Un nouveau clic pendant une bascule : on interrompt l'ancienne et on repart de l'état actuel
        running.forEach(animation => animation.cancel());
        running.clear();

        applyAttributes();

        const all = [...document.querySelectorAll('[data-i18n]')];
        const canAnimate = !reduceMotion && (ANIM.out + ANIM.in) > 0 && all.length > 0 && typeof all[0].animate === 'function';

        const visible = [];
        all.forEach(el => {
            const rect = canAnimate ? rectOf(el) : null;
            if (rect && isOnScreen(rect)) visible.push({ el, rect });
            else applyText(el); // hors écran (ou animation désactivée) : changement immédiat
        });

        swapWithFade(visible);
        document.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { lang } }));
    };

    // API pour les autres scripts : window.I18N.t('clé', 'texte français de secours')
    window.I18N = {
        get lang() { return lang; },
        t: (key, fallback) => (lang === 'en' && key in EN ? EN[key] : fallback),
        dictionary: EN
    };

    // Chargement de la page : pas d'animation, on affiche directement la bonne langue
    applyAttributes();
    document.querySelectorAll('[data-i18n]').forEach(applyText);

    const toggle = document.getElementById('lang-toggle');
    if (toggle) toggle.addEventListener('click', () => setLang(lang === 'fr' ? 'en' : 'fr'));
})();
