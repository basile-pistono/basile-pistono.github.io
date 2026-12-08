// Accès au contenu du site (js/content.js, généré par le CMS) - commun à toutes les pages
// Ordre de chargement : js/content.js, js/data.js, puis le reste (layout, i18n, site, page).

(() => {
    'use strict';

    const FALLBACK_ROLES = ['Art Director', 'Photographer', 'Graphic Designer', 'Motion Designer', 'Sound Designer', 'Music Producer'];

    const content = (typeof SITE_CONTENT !== 'undefined' && SITE_CONTENT) || {};
    const list = value => (Array.isArray(value) ? value : []);

    const projects = list(content.projects);
    const visible = projects.filter(p => p && !p.hidden);

    /* ---------- Textes et liens sûrs ---------- */

    const esc = text => String(text == null ? '' : text)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    // Autorise http(s), mailto et les chemins relatifs ; neutralise javascript: et data:
    const safeUrl = url => {
        const u = String(url == null ? '' : url).trim();
        if (!u) return '';
        if (/^(javascript|data|vbscript):/i.test(u.replace(/[\u0000-\u0020]/g, ''))) return '';
        if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^(https?:|mailto:)/i.test(u)) return '';
        return u;
    };

    // Paragraphes séparés par une ligne vide, **gras** en rouge, retours à la ligne conservés
    const formatText = text => {
        const body = esc(String(text == null ? '' : text).trim());
        if (!body) return '';
        return body.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .split(/\n{2,}/)
            .map(paragraph => '<p>' + paragraph.replace(/\n/g, '<br>') + '</p>')
            .join('');
    };

    /* ---------- Vidéos : YouTube, Vimeo ou fichier ---------- */

    // Reconnaît : youtube.com/watch?v=, youtu.be/, /shorts/, /embed/, /live/, youtube-nocookie.com,
    // et même un code <iframe> collé tel quel. Renvoie aussi l'adresse "regarder sur ..." (repli).
    const YOUTUBE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s"']*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i;
    const VIMEO = /vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d+)/i;

    const videoEmbed = url => {
        const u = String(url == null ? '' : url).trim();
        let m;
        if ((m = u.match(YOUTUBE))) {
            return {
                kind: 'iframe', provider: 'YouTube', id: m[1],
                src: 'https://www.youtube-nocookie.com/embed/' + m[1],
                watch: 'https://www.youtube.com/watch?v=' + m[1],
                thumb: 'https://i.ytimg.com/vi/' + m[1] + '/hqdefault.jpg'
            };
        }
        if ((m = u.match(VIMEO))) {
            return { kind: 'iframe', provider: 'Vimeo', id: m[1], src: 'https://player.vimeo.com/video/' + m[1], watch: 'https://vimeo.com/' + m[1], thumb: '' };
        }
        if (/\.(mp4|webm|ogg)(\?[^#]*)?(#.*)?$/i.test(u) && safeUrl(u)) {
            return { kind: 'video', provider: 'Fichier', src: u };
        }
        return null;
    };

    /* ---------- Accès aux données ---------- */

    const currentLang = () => (window.I18N && window.I18N.lang) || 'fr';
    const pick = (fr, en) => (currentLang() === 'en' && en ? en : fr);

    const projectById = id => visible.find(p => p.id === id) || null;

    const featuredProjects = () => list(content.featured).map(projectById).filter(Boolean);

    const neighbors = id => {
        const i = visible.findIndex(p => p.id === id);
        return { prev: i > 0 ? visible[i - 1] : null, next: i >= 0 && i < visible.length - 1 ? visible[i + 1] : null };
    };

    const roles = () => {
        const r = list(content.roles).map(x => String(x).trim()).filter(Boolean);
        return r.length ? r : FALLBACK_ROLES.slice();
    };

    const softwares = () => list(content.softwares).filter(s => s && s.file);

    const softwareById = id => softwares().find(s => s.id === id) || null;

    const projectUrl = id => 'projet.html?id=' + encodeURIComponent(id);

    window.SiteData = {
        esc, safeUrl, formatText, videoEmbed, pick,
        visibleProjects: () => visible.slice(),
        projectById, featuredProjects, neighbors, projectUrl,
        roles, softwares, softwareById
    };
})();
