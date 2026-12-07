// Gabarit commun à TOUTES les pages ArrowBAZ
// Une seule source de vérité : on modifie ici, toutes les pages suivent.
//
// Dans une page, il suffit de placer :
//   <div data-include="header"></div>
//   <div data-include="contact-band"></div>     (facultatif)
//   <div data-include="footer"></div>
// et d'indiquer sur <body> :
//   data-page="nom-de-la-page"
//   data-root=""        (page à la racine)   ou   data-root="../"   (page dans un sous-dossier)
//
// Ce fichier ajoute aussi, sur chaque page, le bouton retour en haut et le pointeur personnalisé.
// Ordre de chargement : js/layout.js, js/i18n.js, js/site.js, puis le script de la page.
// Les textes portent data-i18n="clé" : leur version anglaise est dans js/i18n.js.

(() => {
    'use strict';

    /* =====================================================
       RÉGLAGES : liens, e-mail, images (à modifier ici)
       ===================================================== */
    const CONFIG = {
        email: 'basilepistono.pro@gmail.com',
        instagram: 'https://instagram.com/baz_png',
        linktree: 'https://linktr.ee/arrowbaz',
        linkedin: 'https://linkedin.com/in/basile-pistono',

        logo: 'images/BAZ_logo.svg',
        cursorDefault: 'images/cursor.svg',        // pointeur normal
        cursorLink: 'images/cursor-pointer.svg'    // pointeur sur liens et boutons
    };

    // Menu du header : "page" repère la page en cours, "anchor" pointe vers une section de l'accueil,
    // "i18n" est la clé de traduction (voir js/i18n.js)
    const NAV_LEFT = [
        { label: 'Mes projets', href: 'projets.html', page: 'projets', i18n: 'nav.projects' },
        { label: 'Mes services', href: 'services.html', page: 'services', i18n: 'nav.services' }
    ];
    const NAV_RIGHT = [
        { label: 'Qui suis-je ?', anchor: 'about', i18n: 'nav.about' },
        { label: 'Contact', anchor: 'contact', i18n: 'nav.contact' }
    ];

    /* =====================================================
       OUTILS
       ===================================================== */
    const ROOT = document.body.dataset.root || '';
    const PAGE = document.body.dataset.page || '';

    // Le bandeau contact est-il présent sur cette page ? (à lire AVANT de remplacer les emplacements)
    const hasContactBand = !!document.querySelector('[data-include="contact-band"]');

    const resolve = item => {
        if (item.href) return ROOT + item.href;
        const local = PAGE === 'home' || (item.anchor === 'contact' && hasContactBand);
        return local ? '#' + item.anchor : ROOT + 'index.html#' + item.anchor;
    };

    const navItem = item =>
        '<li><a href="' + resolve(item) + '"' + (item.page && item.page === PAGE ? ' aria-current="page"' : '') +
        (item.i18n ? ' data-i18n="' + item.i18n + '"' : '') + '>' + item.label + '</a></li>';

    const logo = () =>
        '<img src="' + ROOT + CONFIG.logo + '" alt="BAZ" ' +
        'onerror="this.replaceWith(document.createTextNode(\'BAZ\'))">';

    const STAR = '<svg viewBox="0 0 24 24"><path d="M12 0C12 6.6 17.4 12 24 12C17.4 12 12 17.4 12 24C12 17.4 6.6 12 0 12C6.6 12 12 6.6 12 0Z"/></svg>';

    /* =====================================================
       GABARITS
       ===================================================== */
    const header = () => `
    <header class="site-header">
        <a class="brand brand--mobile" href="${ROOT}index.html" aria-label="BAZ - accueil" data-i18n-aria="aria.home">${logo()}</a>

        <nav class="site-nav" id="site-nav" aria-label="Navigation principale" data-i18n-aria="aria.nav">
            <ul class="nav-list">
                ${NAV_LEFT.map(navItem).join('')}
                <li class="nav-brand"><a class="brand" href="${ROOT}index.html" aria-label="BAZ - accueil" data-i18n-aria="aria.home">${logo()}</a></li>
                ${NAV_RIGHT.map(navItem).join('')}
            </ul>
        </nav>

        <div class="header-tools">
            <button class="lang-toggle" id="lang-toggle" type="button" aria-pressed="false" aria-label="Changer de langue" data-i18n-aria="aria.lang">
                <span class="lang-toggle__label lang-toggle__label--fr" aria-hidden="true">Français</span>
                <span class="lang-toggle__label lang-toggle__label--en" aria-hidden="true">English</span>
                <span class="lang-toggle__knob" aria-hidden="true"></span>
            </button>
            <button class="burger" id="burger" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Menu">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
            </button>
        </div>
    </header>`;

    const contactBand = () => `
    <section class="band band--compact" id="contact" aria-labelledby="contact-title">
        <span class="star-badge star-badge--top" aria-hidden="true">${STAR}</span>

        <h2 id="contact-title" data-i18n="contact.title">Une idée ? Un projet ?</h2>
        <p data-i18n="contact.text">Je suis probablement l'homme de la situation :)<br>N'hésitez pas à me contacter pour parler, je suis flexible et souvent arrangeant !<br>Toujours partant pour vous écouter et faire connaissance, car les relations sont souvent au cœur d'un projet !</p>
        <a class="btn btn--dark" href="mailto:${CONFIG.email}" data-i18n="contact.button">Contactez moi !</a>

        <span class="star-badge star-badge--bottom" aria-hidden="true">${STAR}</span>
    </section>`;

    const footer = () => `
    <footer class="site-footer">
        <div class="footer-grid">
            <div>
                <a class="brand footer-brand" href="${ROOT}index.html" aria-label="BAZ - accueil" data-i18n-aria="aria.home">${logo()}</a>
                <ul class="footer-links">
                    <li><a href="${ROOT}index.html" data-i18n="footer.home">Accueil</a></li>
                    <li><a href="${ROOT}projets.html" data-i18n="footer.projects">Tous mes projets</a></li>
                </ul>
            </div>

            <div class="footer-social">
                <a class="btn btn--sm" href="${CONFIG.instagram}" target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
                    Insta
                </a>
                <a class="btn btn--sm" href="${CONFIG.linktree}" target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>
                    Music Linktree
                </a>
                <a class="btn btn--sm" href="${CONFIG.linkedin}" target="_blank" rel="noopener noreferrer">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v5M8 8v.01M12 16v-5m0 2c0-1.5 1-2 2-2s2 .8 2 2v3"/></svg>
                    Linkedin
                </a>
                <a class="btn btn--sm" href="mailto:${CONFIG.email}">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
                    Email
                </a>
            </div>
        </div>

        <p class="footer-copy" data-i18n="footer.copy">© 2026 Basile Pistono · Tous droits réservés</p>
    </footer>`;

    const scrollTopButton = () => `
    <button id="scroll-top" type="button" aria-label="Retour en haut" data-i18n-aria="aria.top">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7"/></svg>
    </button>`;

    const cursor = () => `
    <div class="cursor" id="cursor" aria-hidden="true">
        <img class="cursor__img cursor__img--default" src="${ROOT}${CONFIG.cursorDefault}" alt="">
        <img class="cursor__img cursor__img--link" src="${ROOT}${CONFIG.cursorLink}" alt="">
    </div>`;

    /* =====================================================
       INJECTION
       ===================================================== */
    const BUILDERS = {
        'header': header,
        'contact-band': contactBand,
        'footer': footer
    };

    document.querySelectorAll('[data-include]').forEach(el => {
        const build = BUILDERS[el.dataset.include];
        if (build) el.outerHTML = build();
        else console.warn('[layout] emplacement inconnu :', el.dataset.include);
    });

    document.body.insertAdjacentHTML('beforeend', scrollTopButton() + cursor());
})();
