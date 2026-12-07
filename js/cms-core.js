// Cœur du CMS ArrowBAZ : logique pure (aucune interface), utilisée par js/admin.js
// et testable seule. Gère le modèle de données, le nettoyage, la validation,
// l'écriture de js/content.js et la fabrication du ZIP d'export.

(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.CMSCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /* =====================================================
       CATÉGORIES (mêmes identifiants que les filtres du site)
       ===================================================== */
    const CATEGORIES = [
        { id: 'graphic-design', label: 'Graphisme' },
        { id: 'motion-design', label: 'Motion design · VFX' },
        { id: 'video', label: 'Video' },
        { id: 'photo', label: 'Photo' },
        { id: 'music', label: 'Musique/son' },
        { id: '3d', label: '3D' }
    ];
    const CATEGORY_IDS = CATEGORIES.map(c => c.id);

    /* =====================================================
       TEXTE ET NOMS DE FICHIERS
       ===================================================== */
    const slugify = text => String(text == null ? '' : text)
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        .slice(0, 60).replace(/-+$/, '');

    const extOf = filename => {
        const m = String(filename).toLowerCase().match(/\.([a-z0-9]{1,5})$/);
        return m ? m[1] : '';
    };

    // "pub-nothing" -> "pub-nothing-2" si déjà pris
    const uniqueSlug = (base, taken) => {
        const root = slugify(base) || 'projet';
        let slug = root, n = 2;
        while (taken.has(slug)) slug = root + '-' + n++;
        return slug;
    };

    // Chemin de fichier unique dans un dossier : images/projects/x/photo.jpg, photo-2.jpg...
    const uniquePath = (dir, filename, taken) => {
        const ext = extOf(filename);
        const name = slugify(String(filename).replace(/\.[a-z0-9]{1,5}$/i, '')) || 'image';
        let n = 1, path;
        do {
            path = dir + name + (n > 1 ? '-' + n : '') + (ext ? '.' + ext : '');
            n++;
        } while (taken.has(path));
        return path;
    };

    const moveItem = (array, from, to) => {
        const copy = array.slice();
        if (from < 0 || from >= copy.length || to < 0 || to >= copy.length) return copy;
        const [item] = copy.splice(from, 1);
        copy.splice(to, 0, item);
        return copy;
    };

    /* =====================================================
       MODÈLE DE DONNÉES
       ===================================================== */
    const str = v => (typeof v === 'string' ? v : (v == null ? '' : String(v)));
    const arr = v => (Array.isArray(v) ? v : []);

    const emptyProject = id => ({
        id,
        title: '',
        categories: [],
        role: '', role_en: '',
        year: '',
        credits: [],
        media: [],
        description: '', description_en: '',
        tech: { softwares: [], hardware: [] },
        link: { label: '', url: '' },
        thumbnail: '',
        hidden: false
    });

    const normalizeMedia = m => {
        if (!m || typeof m !== 'object') return null;
        if (m.type === 'image') return { type: 'image', src: str(m.src), alt: str(m.alt) };
        if (m.type === 'video') return { type: 'video', url: str(m.url) };
        if (m.type === 'gallery') {
            return { type: 'gallery', images: arr(m.images).map(i => ({ src: str(i && i.src), alt: str(i && i.alt) })) };
        }
        return null;
    };

    const normalizeProject = p => {
        p = p && typeof p === 'object' ? p : {};
        return {
            id: str(p.id),
            title: str(p.title),
            categories: arr(p.categories).filter(c => CATEGORY_IDS.includes(c)),
            role: str(p.role), role_en: str(p.role_en),
            year: str(p.year),
            credits: arr(p.credits).map(c => ({ name: str(c && c.name), role: str(c && c.role), url: str(c && c.url) })),
            media: arr(p.media).map(normalizeMedia).filter(Boolean),
            description: str(p.description), description_en: str(p.description_en),
            tech: {
                softwares: arr(p.tech && p.tech.softwares).map(str),
                hardware: arr(p.tech && p.tech.hardware).map(str)
            },
            link: { label: str(p.link && p.link.label), url: str(p.link && p.link.url) },
            thumbnail: str(p.thumbnail),
            hidden: p.hidden === true
        };
    };

    // Structure complète avec valeurs par défaut (garde les éléments vides : c'est le brouillon du CMS)
    const normalizeContent = raw => {
        raw = raw && typeof raw === 'object' ? raw : {};
        return {
            roles: arr(raw.roles).map(str),
            featured: arr(raw.featured).map(str),
            softwares: arr(raw.softwares).map(s => ({ id: str(s && s.id), name: str(s && s.name), file: str(s && s.file) })),
            projects: arr(raw.projects).map(normalizeProject)
        };
    };

    // Version prête à publier : retire tout ce qui est vide ou orphelin
    const cleanForExport = content => {
        const c = normalizeContent(content);
        const softwareIds = new Set(c.softwares.filter(s => s.id).map(s => s.id));
        const projectIds = new Set(c.projects.map(p => p.id));
        const seen = new Set();

        return {
            roles: c.roles.map(r => r.trim()).filter(Boolean),
            featured: c.featured.filter(id => projectIds.has(id) && !seen.has(id) && seen.add(id)),
            softwares: c.softwares
                .map(s => ({ id: s.id.trim(), name: s.name.trim(), file: s.file.trim() }))
                .filter(s => s.id && s.file),
            projects: c.projects.map(p => ({
                ...p,
                title: p.title.trim(),
                role: p.role.trim(), role_en: p.role_en.trim(),
                year: p.year.trim(),
                credits: p.credits.map(x => ({ name: x.name.trim(), role: x.role.trim(), url: x.url.trim() })).filter(x => x.name),
                media: p.media
                    .map(m => {
                        if (m.type === 'gallery') return { ...m, images: m.images.filter(i => i.src) };
                        if (m.type === 'video') return { ...m, url: m.url.trim() };
                        return m;
                    })
                    .filter(m => (m.type === 'image' ? m.src : m.type === 'video' ? m.url : m.images.length > 0)),
                description: p.description.trim(), description_en: p.description_en.trim(),
                tech: {
                    softwares: [...new Set(p.tech.softwares)].filter(id => softwareIds.has(id)),
                    hardware: p.tech.hardware.map(h => h.trim()).filter(Boolean)
                },
                link: { label: p.link.label.trim(), url: p.link.url.trim() }
            }))
        };
    };

    // Tous les fichiers d'images/vidéos locaux utilisés par le contenu
    const referencedPaths = content => {
        const c = cleanForExport(content);
        const paths = new Set();
        const add = p => { if (p && !/^[a-z][a-z0-9+.-]*:/i.test(p) && !p.startsWith('//')) paths.add(p); };
        c.softwares.forEach(s => add(s.file));
        c.projects.forEach(p => {
            add(p.thumbnail);
            p.media.forEach(m => {
                if (m.type === 'image') add(m.src);
                if (m.type === 'gallery') m.images.forEach(i => add(i.src));
            });
        });
        return paths;
    };

    /* =====================================================
       VALIDATION (avertissements avant publication)
       ===================================================== */
    const validateContent = content => {
        const c = normalizeContent(content);
        const out = [];
        const add = (level, where, message) => out.push({ level, where, message });

        if (!c.roles.some(r => r.trim())) add('warn', 'Métiers', 'Aucun métier : le titre de l\'accueil affichera la liste par défaut.');

        const ids = new Map();
        c.projects.forEach((p, i) => {
            const name = p.title.trim() || ('Projet n°' + (i + 1));
            if (!p.title.trim()) add('error', name, 'Le titre est obligatoire.');
            if (ids.has(p.id)) add('error', name, 'Identifiant en double : ' + p.id);
            ids.set(p.id, true);
            if (p.hidden) return;
            if (!p.thumbnail) add('warn', name, 'Pas de miniature : la carte restera grise.');
            if (!p.categories.length) add('warn', name, 'Aucune catégorie : le projet n\'apparaîtra sous aucun filtre.');
            p.media.forEach((m, k) => {
                if (m.type === 'image' && !m.src) add('warn', name, 'Un bloc photo est vide (n°' + (k + 1) + ').');
                if (m.type === 'video' && !m.url.trim()) add('warn', name, 'Un bloc vidéo est vide (n°' + (k + 1) + ').');
                if (m.type === 'gallery' && !m.images.some(x => x.src)) add('warn', name, 'Une galerie est vide (n°' + (k + 1) + ').');
            });
            if (p.link.url.trim() && !/^(https?:\/\/|mailto:|\/|[\w.-]+\.[a-z]{2,})/i.test(p.link.url.trim())) {
                add('warn', name, 'Le lien de la production semble invalide : ' + p.link.url);
            }
        });

        const projectIds = new Set(c.projects.map(p => p.id));
        c.featured.forEach(id => { if (!projectIds.has(id)) add('warn', 'Accueil', 'Un projet à la une n\'existe plus et sera ignoré : ' + id); });
        c.featured.forEach(id => {
            const p = c.projects.find(x => x.id === id);
            if (p && p.hidden) add('warn', 'Accueil', '« ' + (p.title || id) + ' » est masqué : il n\'apparaîtra pas à l\'accueil.');
        });
        return out;
    };

    /* =====================================================
       ÉCRITURE DE js/content.js
       ===================================================== */
    const HEADER =
        '// Contenu du site ArrowBAZ : fichier généré par le CMS (admin.html).\n' +
        '// Ne le modifiez pas à la main : vos changements seraient écrasés au prochain export.\n\n';

    const serializeContent = content => {
        const json = JSON.stringify(cleanForExport(content), null, 2)
            .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
        return HEADER + 'const SITE_CONTENT = ' + json + ';\n';
    };

    /* =====================================================
       ZIP (sans compression, lisible par tous les logiciels)
       ===================================================== */
    let crcTable = null;
    const crc32 = bytes => {
        if (!crcTable) {
            crcTable = new Uint32Array(256);
            for (let n = 0; n < 256; n++) {
                let c = n;
                for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
                crcTable[n] = c >>> 0;
            }
        }
        let crc = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
        return (crc ^ 0xFFFFFFFF) >>> 0;
    };

    const buildZip = (files, now) => {
        const encoder = new TextEncoder();
        const date = now || new Date();
        const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
        const dosDate = (((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()) & 0xFFFF;

        const parts = [];
        const central = [];
        let offset = 0;

        files.forEach(file => {
            const name = encoder.encode(file.path);
            const data = file.data;
            const crc = crc32(data);

            const local = new Uint8Array(30 + name.length);
            const lv = new DataView(local.buffer);
            lv.setUint32(0, 0x04034b50, true);
            lv.setUint16(4, 20, true);
            lv.setUint16(6, 0x0800, true);          // noms en UTF-8
            lv.setUint16(8, 0, true);               // méthode : stockage simple
            lv.setUint16(10, dosTime, true);
            lv.setUint16(12, dosDate, true);
            lv.setUint32(14, crc, true);
            lv.setUint32(18, data.length, true);
            lv.setUint32(22, data.length, true);
            lv.setUint16(26, name.length, true);
            lv.setUint16(28, 0, true);
            local.set(name, 30);

            const entry = new Uint8Array(46 + name.length);
            const ev = new DataView(entry.buffer);
            ev.setUint32(0, 0x02014b50, true);
            ev.setUint16(4, 20, true);
            ev.setUint16(6, 20, true);
            ev.setUint16(8, 0x0800, true);
            ev.setUint16(10, 0, true);
            ev.setUint16(12, dosTime, true);
            ev.setUint16(14, dosDate, true);
            ev.setUint32(16, crc, true);
            ev.setUint32(20, data.length, true);
            ev.setUint32(24, data.length, true);
            ev.setUint16(28, name.length, true);
            ev.setUint32(42, offset, true);
            entry.set(name, 46);

            parts.push(local, data);
            central.push(entry);
            offset += local.length + data.length;
        });

        const centralSize = central.reduce((n, e) => n + e.length, 0);
        const end = new Uint8Array(22);
        const dv = new DataView(end.buffer);
        dv.setUint32(0, 0x06054b50, true);
        dv.setUint16(8, files.length, true);
        dv.setUint16(10, files.length, true);
        dv.setUint32(12, centralSize, true);
        dv.setUint32(16, offset, true);

        const all = parts.concat(central, [end]);
        const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
        let pos = 0;
        all.forEach(p => { out.set(p, pos); pos += p.length; });
        return out;
    };

    return {
        CATEGORIES, CATEGORY_IDS,
        slugify, extOf, uniqueSlug, uniquePath, moveItem,
        emptyProject, normalizeContent, cleanForExport, referencedPaths, validateContent,
        serializeContent, crc32, buildZip
    };
});
