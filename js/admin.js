// Interface du CMS ArrowBAZ (admin.html)
// Travaille sur un BROUILLON enregistré dans ce navigateur (localStorage + IndexedDB pour les images).
// Rien n'est envoyé sur Internet : l'onglet « Publier » fabrique un ZIP à décompresser dans le dossier du site.
// La logique de données (nettoyage, export, ZIP) est dans js/cms-core.js.

(() => {
    'use strict';

    const C = window.CMSCore;
    const DRAFT_KEY = 'arrowbaz-cms-draft-v1';

    const $ = (selector, root = document) => root.querySelector(selector);
    const esc = text => String(text == null ? '' : text)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const clone = value => JSON.parse(JSON.stringify(value));
    const plural = (n, one, many) => n + ' ' + (n > 1 ? many : one);

    const main = $('#cms-main');
    const nav = $('#cms-nav');
    const statusEl = $('#cms-status');
    const toastEl = $('#cms-toast');

    /* =====================================================
       ÉTAT : version publiée + brouillon
       ===================================================== */
    let published = C.normalizeContent(typeof SITE_CONTENT !== 'undefined' ? SITE_CONTENT : {});

    const loadDraft = () => {
        try {
            const raw = localStorage.getItem(DRAFT_KEY);
            return raw ? C.normalizeContent(JSON.parse(raw)) : null;
        } catch (e) { return null; }
    };

    let content = loadDraft() || clone(published);

    const ui = {
        tab: 'projects',
        selectedId: content.projects.length ? content.projects[0].id : null,
        search: '',
        focus: null
    };

    const save = () => {
        try { localStorage.setItem(DRAFT_KEY, JSON.stringify(content)); }
        catch (e) { toast('Impossible d\'enregistrer le brouillon dans ce navigateur.', true); }
        updateStatus();
    };

    const project = id => content.projects.find(p => p.id === id) || null;
    const selected = () => project(ui.selectedId);
    const projectDir = p => 'images/projects/' + p.id + '/';

    /* =====================================================
       FICHIERS EN ATTENTE (images ajoutées, pas encore publiées)
       Gardés en mémoire + dans IndexedDB pour survivre à un rechargement.
       ===================================================== */
    const store = {
        mem: new Map(),
        urls: new Map(),
        db: null,

        async init() {
            try {
                this.db = await new Promise((resolve, reject) => {
                    const request = indexedDB.open('arrowbaz-cms', 1);
                    request.onupgradeneeded = () => request.result.createObjectStore('files');
                    request.onsuccess = () => resolve(request.result);
                    request.onerror = () => reject(request.error);
                });
                await new Promise((resolve, reject) => {
                    const cursor = this.db.transaction('files', 'readonly').objectStore('files').openCursor();
                    cursor.onsuccess = () => {
                        const hit = cursor.result;
                        if (hit) { this.mem.set(hit.key, hit.value); hit.continue(); } else resolve();
                    };
                    cursor.onerror = () => reject(cursor.error);
                });
            } catch (e) {
                this.db = null; // navigation privée : les images resteront en mémoire jusqu'à la fermeture de l'onglet
            }
        },

        has(path) { return this.mem.has(path); },
        get(path) { return this.mem.get(path); },
        keys() { return [...this.mem.keys()]; },

        put(path, blob) {
            this.mem.set(path, blob);
            this.revoke(path);
            if (this.db) { try { this.db.transaction('files', 'readwrite').objectStore('files').put(blob, path); } catch (e) { /* ignoré */ } }
        },

        remove(path) {
            this.mem.delete(path);
            this.revoke(path);
            if (this.db) { try { this.db.transaction('files', 'readwrite').objectStore('files').delete(path); } catch (e) { /* ignoré */ } }
        },

        clear() { this.keys().forEach(path => this.remove(path)); },

        revoke(path) {
            if (this.urls.has(path)) { URL.revokeObjectURL(this.urls.get(path)); this.urls.delete(path); }
        },

        // Adresse à afficher dans l'aperçu : fichier en attente, sinon fichier déjà publié sur le site
        src(path) {
            if (!path) return '';
            if (!this.mem.has(path)) return path;
            if (!this.urls.has(path)) this.urls.set(path, URL.createObjectURL(this.mem.get(path)));
            return this.urls.get(path);
        }
    };

    // Retire les fichiers en attente qui ne sont plus utilisés nulle part
    const gc = () => {
        const used = C.referencedPaths(content);
        store.keys().forEach(path => { if (!used.has(path)) store.remove(path); });
    };

    const takenPaths = () => new Set([...C.referencedPaths(content), ...store.keys()]);

    /* =====================================================
       OUTILS : notification, fichiers, images
       ===================================================== */
    let toastTimer = null;
    const toast = (message, isError) => {
        toastEl.textContent = message;
        toastEl.classList.toggle('is-error', !!isError);
        toastEl.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), isError ? 6000 : 2600);
    };

    const formatBytes = n => (n < 1024 ? n + ' o' : n < 1048576 ? Math.round(n / 1024) + ' Ko' : (n / 1048576).toFixed(1) + ' Mo');

    // Ouvre le sélecteur de fichiers (à appeler directement depuis un clic)
    const pickFiles = ({ accept = 'image/*', multiple = false } = {}) => new Promise(resolve => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        input.multiple = multiple;
        input.style.display = 'none';
        document.body.appendChild(input);
        input.addEventListener('change', () => { const files = [...input.files]; input.remove(); resolve(files); });
        input.addEventListener('cancel', () => { input.remove(); resolve([]); });
        input.click();
    });

    const isImage = file => /^image\//.test(file.type) || /\.(jpe?g|png|webp|gif|svg|avif)$/i.test(file.name);

    // Réduit le poids d'une photo : 2400 px max (1400 pour les miniatures), JPEG 86 %
    const prepareImage = async (file, maxEdge) => {
        const asIs = { blob: file, name: file.name };
        if (!$('#cms-optimize').checked || /svg|gif/.test(file.type)) return asIs;
        try {
            const bitmap = await createImageBitmap(file);
            const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
            if (scale === 1 && file.size < 1500000) { bitmap.close(); return asIs; } // déjà léger
            const width = Math.round(bitmap.width * scale);
            const height = Math.round(bitmap.height * scale);
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
            bitmap.close();
            const png = file.type === 'image/png';
            const blob = await new Promise(resolve => canvas.toBlob(resolve, png ? 'image/png' : 'image/jpeg', 0.86));
            if (!blob || (scale === 1 && blob.size >= file.size)) return asIs;
            return { blob, name: file.name.replace(/\.[^.]+$/, '') + (png ? '.png' : '.jpg') };
        } catch (e) {
            return asIs;
        }
    };

    const saveImage = async (file, dir, maxEdge, forcedName) => {
        if (!isImage(file)) throw new Error('« ' + file.name + ' » n\'est pas une image.');
        const { blob, name } = await prepareImage(file, maxEdge);
        const path = C.uniquePath(dir, forcedName ? forcedName + '.' + (C.extOf(name) || 'png') : name, takenPaths());
        store.put(path, blob);
        return path;
    };

    const download = (blob, filename) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    };

    const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '').replace(/^(\d{8})/, '$1-');

    /* =====================================================
       STATUT (barre du haut)
       ===================================================== */
    const pendingPaths = () => [...C.referencedPaths(content)].filter(path => store.has(path));

    function updateStatus() {
        const changed = JSON.stringify(C.cleanForExport(content)) !== JSON.stringify(C.cleanForExport(published));
        const pending = pendingPaths().length;
        const dirty = changed || pending > 0;
        statusEl.className = 'cms-status ' + (dirty ? 'is-dirty' : 'is-clean');
        statusEl.textContent = dirty
            ? '● Modifications non publiées' + (pending ? ' · ' + plural(pending, 'fichier', 'fichiers') + ' à envoyer' : '')
            : '✓ Identique au site publié';
    }

    /* =====================================================
       VUE : MÉTIERS
       ===================================================== */
    const moveButtons = (action, index, last, extra = '') =>
        `<button class="cms-icon-btn" type="button" data-action="${action}" data-index="${index}" data-dir="-1" ${extra} ${index === 0 ? 'disabled' : ''} aria-label="Monter">↑</button>` +
        `<button class="cms-icon-btn" type="button" data-action="${action}" data-index="${index}" data-dir="1" ${extra} ${index === last ? 'disabled' : ''} aria-label="Descendre">↓</button>`;

    function viewRoles() {
        const last = content.roles.length - 1;
        const rows = content.roles.map((role, i) => `
            <li class="cms-row">
                <span class="cms-row__num">${i + 1}</span>
                <input class="cms-input" type="text" data-role-index="${i}" value="${esc(role)}" placeholder="Ex. Art Director" aria-label="Métier ${i + 1}">
                ${moveButtons('move-role', i, last)}
                <button class="cms-icon-btn" type="button" data-action="remove-role" data-index="${i}" aria-label="Supprimer">✕</button>
            </li>`).join('');

        return `
            <h1>Métiers</h1>
            <p class="cms-lead">Ces métiers défilent dans le titre de l'accueil : « Hello, je suis Basile, votre prochain <strong>…</strong> ».
            Ils s'affichent tels quels en français et en anglais, dans l'ordre ci-dessous.</p>
            <ol class="cms-rows">${rows || '<li class="cms-hint">Aucun métier pour le moment.</li>'}</ol>
            <button class="cms-btn" type="button" data-action="add-role">+ Ajouter un métier</button>`;
    }

    /* =====================================================
       VUE : PROJETS À LA UNE (accueil)
       ===================================================== */
    function viewFeatured() {
        const last = content.featured.length - 1;
        const rows = content.featured.map((id, i) => {
            const p = project(id);
            const body = p
                ? `<img class="cms-row__thumb" src="${esc(store.src(p.thumbnail))}" alt="">
                   <span class="cms-row__label">${esc(p.title || 'Sans titre')}<span class="cms-row__sub">${p.hidden ? '⚠ Masqué : n\'apparaîtra pas sur l\'accueil' : esc(p.categories.map(categoryLabel).join(' · '))}</span></span>`
                : `<span class="cms-row__label">Projet introuvable<span class="cms-row__sub">${esc(id)} (sera ignoré)</span></span>`;
            return `<li class="cms-row"><span class="cms-row__num">${i + 1}</span>${body}${moveButtons('move-featured', i, last)}
                <button class="cms-icon-btn" type="button" data-action="remove-featured" data-index="${i}" aria-label="Retirer">✕</button></li>`;
        }).join('');

        const options = content.projects.filter(p => !content.featured.includes(p.id))
            .map(p => `<option value="${esc(p.id)}">${esc(p.title || 'Sans titre')}${p.hidden ? ' (masqué)' : ''}</option>`).join('');

        return `
            <h1>Projets à la une</h1>
            <p class="cms-lead">Les projets de la section « Du concret ? En voilà » de l'accueil. L'ordre ci-dessous est l'ordre d'affichage.
            L'accueil montre deux lignes de 8 vignettes : avec moins de 16 projets, certaines vignettes se répètent.</p>
            <p class="cms-hint" style="margin-bottom:1rem">${plural(content.featured.length, 'projet', 'projets')} à la une.</p>
            <ol class="cms-rows">${rows || '<li class="cms-hint">Aucun projet à la une.</li>'}</ol>
            <div class="cms-select-row">
                <select class="cms-input" id="featured-add" aria-label="Projet à ajouter" ${options ? '' : 'disabled'}>${options || '<option>Tous les projets sont déjà à la une</option>'}</select>
                <button class="cms-btn" type="button" data-action="add-featured" ${options ? '' : 'disabled'}>+ Ajouter à la une</button>
            </div>`;
    }

    /* =====================================================
       VUE : LOGICIELS
       ===================================================== */
    function viewSoftwares() {
        const last = content.softwares.length - 1;
        const rows = content.softwares.map((s, i) => `
            <li class="cms-row">
                <img class="cms-row__logo" src="${esc(store.src(s.file))}" alt="" onerror="this.style.visibility='hidden'">
                <span class="cms-row__label">
                    <input class="cms-input" type="text" data-soft-index="${i}" value="${esc(s.name)}" aria-label="Nom du logiciel">
                    <span class="cms-row__sub">${esc(s.file)}</span>
                </span>
                <button class="cms-btn cms-btn--small" type="button" data-action="replace-software" data-index="${i}">Changer le logo</button>
                ${moveButtons('move-software', i, last)}
                <button class="cms-icon-btn" type="button" data-action="remove-software" data-index="${i}" aria-label="Supprimer">✕</button>
            </li>`).join('');

        return `
            <h1>Logiciels</h1>
            <p class="cms-lead">Votre bibliothèque de logiciels. Chaque logo peut être coché dans la section « Informations techniques » d'un projet,
            et la liste complète défile dans le bandeau de l'accueil (section « Qui suis-je ? »), dans l'ordre ci-dessous.</p>
            <ol class="cms-rows">${rows || '<li class="cms-hint">Aucun logiciel pour le moment.</li>'}</ol>
            <div class="cms-card">
                <h2>Ajouter un logiciel</h2>
                <div class="cms-select-row" style="margin-top:0">
                    <input class="cms-input" type="text" id="new-soft-name" placeholder="Nom du logiciel (ex. DaVinci Resolve)" aria-label="Nom du nouveau logiciel">
                    <button class="cms-btn" type="button" data-action="add-software">Choisir le logo et ajouter</button>
                </div>
                <p class="cms-hint" style="margin-top:0.6rem">Un logo carré en SVG ou PNG fonctionne le mieux (clair sur fond noir).</p>
            </div>`;
    }

    /* =====================================================
       VUE : PROJETS
       ===================================================== */
    const categoryLabel = id => (C.CATEGORIES.find(c => c.id === id) || { label: id }).label;

    const listItems = () => {
        const q = ui.search.trim().toLowerCase();
        const items = content.projects.map((p, i) => ({ p, i }))
            .filter(({ p }) => !q || p.title.toLowerCase().includes(q) || p.id.includes(q));
        const reorder = !q;
        const last = content.projects.length - 1;

        return items.map(({ p, i }) => {
            const meta = [p.year, p.categories.map(categoryLabel).join(', ')].filter(Boolean).join(' · ');
            const badges = (p.hidden ? ' <span class="cms-badge">Masqué</span>' : '') +
                (!p.thumbnail && !p.hidden ? ' <span class="cms-badge cms-badge--warn">Sans miniature</span>' : '');
            return `
            <div class="cms-list-item ${p.id === ui.selectedId ? 'is-selected' : ''} ${p.hidden ? 'is-hidden' : ''}" data-action="select-project" data-id="${esc(p.id)}" tabindex="0" role="button">
                <div class="cms-list-thumb">${p.thumbnail ? `<img src="${esc(store.src(p.thumbnail))}" alt="" onerror="this.remove()">` : ''}</div>
                <div>
                    <div class="cms-list-title" data-list-title="${esc(p.id)}">${esc(p.title || 'Sans titre')}</div>
                    <div class="cms-list-meta">${esc(meta)}${badges}</div>
                </div>
                <div class="cms-list-tools">${reorder ? moveButtons('move-project', i, last) : ''}</div>
            </div>`;
        }).join('') || '<p class="cms-hint">Aucun projet.</p>';
    };

    const videoStatus = url => {
        if (!url.trim()) return '';
        const video = window.SiteData.videoEmbed(url);
        if (video) return '✓ ' + (video.kind === 'video' ? 'Fichier vidéo' : video.provider) + ' détecté.';
        return '⚠ Lien non reconnu : la vidéo s\'affichera comme un simple bouton (YouTube et Vimeo sont intégrés).';
    };

    function mediaBlock(m, i, last) {
        const tools = `<div class="cms-block__tools">${moveButtons('move-block', i, last)}
            <button class="cms-icon-btn" type="button" data-action="remove-block" data-index="${i}" aria-label="Supprimer ce bloc">✕</button></div>`;
        let title = '', body = '';

        if (m.type === 'image') {
            title = 'Photo';
            body = (m.src ? `<img class="cms-preview" src="${esc(store.src(m.src))}" alt="">` : '<div class="cms-preview cms-preview--empty">Aucune photo choisie</div>') +
                `<button class="cms-btn cms-btn--small" type="button" data-action="pick-block-image" data-index="${i}">${m.src ? 'Changer la photo' : 'Choisir une photo'}</button>
                 <label class="cms-field" style="margin-top:0.8rem"><span>Description de la photo (facultatif, pour l'accessibilité)</span>
                 <input type="text" data-block-index="${i}" data-block-field="alt" value="${esc(m.alt)}"></label>`;
        } else if (m.type === 'video') {
            title = 'Vidéo';
            body = `<label class="cms-field"><span>Lien de la vidéo (YouTube, Vimeo ou fichier .mp4)</span>
                    <input type="text" inputmode="url" data-block-index="${i}" data-block-field="url" value="${esc(m.url)}" placeholder="https://www.youtube.com/watch?v=..."></label>
                    <p class="cms-hint" data-video-status="${i}">${esc(videoStatus(m.url))}</p>`;
        } else {
            title = 'Galerie de photos (' + m.images.length + ')';
            const lastImage = m.images.length - 1;
            body = `<div class="cms-gallery">${m.images.map((img, k) => `
                <figure><img src="${esc(store.src(img.src))}" alt="">
                <figcaption>
                    <button class="cms-icon-btn" type="button" data-action="gallery-move" data-index="${i}" data-image="${k}" data-dir="-1" ${k === 0 ? 'disabled' : ''} aria-label="Reculer">◀</button>
                    <button class="cms-icon-btn" type="button" data-action="gallery-remove" data-index="${i}" data-image="${k}" aria-label="Retirer">✕</button>
                    <button class="cms-icon-btn" type="button" data-action="gallery-move" data-index="${i}" data-image="${k}" data-dir="1" ${k === lastImage ? 'disabled' : ''} aria-label="Avancer">▶</button>
                </figcaption></figure>`).join('')}</div>
                <button class="cms-btn cms-btn--small" type="button" data-action="gallery-add" data-index="${i}">+ Ajouter des photos</button>`;
        }
        return `<div class="cms-block"><div class="cms-block__head"><span class="cms-block__title">${title}</span>${tools}</div>${body}</div>`;
    }

    function projectEditor(p) {
        const cats = C.CATEGORIES.map(c => `<label class="cms-chip"><input type="checkbox" data-cat="${c.id}" ${p.categories.includes(c.id) ? 'checked' : ''}><span>${esc(c.label)}</span></label>`).join('');

        const tiles = content.softwares.length
            ? content.softwares.map(s => {
                const on = p.tech.softwares.includes(s.id);
                return `<button class="cms-tile ${on ? 'is-on' : ''}" type="button" data-action="toggle-software" data-id="${esc(s.id)}" aria-pressed="${on}">
                    <img src="${esc(store.src(s.file))}" alt="" onerror="this.style.visibility='hidden'">${esc(s.name)}</button>`;
            }).join('')
            : '<p class="cms-hint">Aucun logiciel disponible : ajoutez-en dans l\'onglet « Logiciels ».</p>';

        const credits = p.credits.map((c, i) => `
            <div class="cms-row cms-row--credit">
                <input class="cms-input" type="text" data-credit-index="${i}" data-credit-field="name" value="${esc(c.name)}" placeholder="Nom" aria-label="Nom">
                <input class="cms-input" type="text" data-credit-index="${i}" data-credit-field="role" value="${esc(c.role)}" placeholder="Rôle (ex. Prise de son)" aria-label="Rôle">
                <input class="cms-input" type="text" data-credit-index="${i}" data-credit-field="url" value="${esc(c.url)}" placeholder="Lien (facultatif)" aria-label="Lien">
                <button class="cms-icon-btn" type="button" data-action="remove-credit" data-index="${i}" aria-label="Supprimer ce crédit">✕</button>
            </div>`).join('');

        const lastBlock = p.media.length - 1;
        const blocks = p.media.map((m, i) => mediaBlock(m, i, lastBlock)).join('');

        return `
            <h1>${esc(p.title || 'Sans titre')}</h1>
            <p class="cms-hint" style="margin-bottom:1.2rem">Adresse de la page : <code>projet.html?id=${esc(p.id)}</code></p>

            <section class="cms-card">
                <h2>Informations</h2>
                <label class="cms-field"><span>Titre du projet</span><input type="text" data-field="title" value="${esc(p.title)}"></label>
                <div class="cms-field"><span class="cms-label">Catégories</span><div class="cms-chips">${cats}</div></div>
                <div class="cms-grid-2">
                    <label class="cms-field"><span>Année de création</span><input type="text" inputmode="numeric" maxlength="9" data-field="year" value="${esc(p.year)}" placeholder="2025"></label>
                    <label class="cms-field"><span>Mon rôle dans la production</span><input type="text" data-field="role" value="${esc(p.role)}" placeholder="Réalisation, montage, étalonnage"></label>
                </div>
                <details class="cms-details"><summary>Version anglaise du rôle (facultatif)</summary>
                    <label class="cms-field"><span>Role (English)</span><input type="text" data-field="role_en" value="${esc(p.role_en)}"></label>
                </details>
                <label class="cms-check"><input type="checkbox" data-field="hidden" ${p.hidden ? 'checked' : ''}><span>Masquer ce projet (brouillon : il n'apparaît nulle part sur le site)</span></label>
            </section>

            <section class="cms-card">
                <h2>Miniature</h2>
                ${p.thumbnail ? `<img class="cms-preview" src="${esc(store.src(p.thumbnail))}" alt="Miniature">` : '<div class="cms-preview cms-preview--empty">Aucune miniature</div>'}
                <div class="cms-addbar">
                    <button class="cms-btn cms-btn--small" type="button" data-action="pick-thumbnail">${p.thumbnail ? 'Changer la miniature' : 'Choisir la miniature'}</button>
                    ${p.thumbnail ? '<button class="cms-btn cms-btn--small cms-btn--danger" type="button" data-action="remove-thumbnail">Retirer</button>' : ''}
                </div>
                <p class="cms-hint" style="margin-top:0.6rem">Affichée sur la page « Mes projets » et sur l'accueil. Format 3:2 conseillé (par ex. 1200 × 800).</p>
            </section>

            <section class="cms-card">
                <h2>Contenus de la page (photos, vidéos, galeries)</h2>
                ${blocks || '<p class="cms-hint" style="margin-bottom:0.8rem">Aucun contenu. Ajoutez des blocs : ils s\'affichent dans cet ordre sur la page du projet.</p>'}
                <div class="cms-addbar">
                    <button class="cms-btn cms-btn--small" type="button" data-action="add-block" data-type="video">+ Vidéo</button>
                    <button class="cms-btn cms-btn--small" type="button" data-action="add-block" data-type="image">+ Photo</button>
                    <button class="cms-btn cms-btn--small" type="button" data-action="add-block" data-type="gallery">+ Galerie de photos</button>
                </div>
            </section>

            <section class="cms-card">
                <h2>Présentation du projet</h2>
                <label class="cms-field"><span>Texte (laissez une ligne vide entre deux paragraphes ; <code>**mot**</code> met en rouge et en gras)</span>
                    <textarea data-field="description">${esc(p.description)}</textarea></label>
                <details class="cms-details"><summary>Version anglaise (facultatif)</summary>
                    <label class="cms-field"><span>Description (English)</span><textarea data-field="description_en">${esc(p.description_en)}</textarea></label>
                </details>
            </section>

            <section class="cms-card">
                <h2>Informations techniques</h2>
                <div class="cms-field"><span class="cms-label">Logiciels utilisés (cliquez pour sélectionner)</span><div class="cms-tiles">${tiles}</div></div>
                <label class="cms-field"><span>Matériel utilisé (une ligne par élément)</span>
                    <textarea data-field="hardware" style="min-height:6rem" placeholder="Sony A7 III&#10;DJI Ronin SC">${esc(p.tech.hardware.join('\n'))}</textarea></label>
            </section>

            <section class="cms-card">
                <h2>Crédits</h2>
                <p class="cms-hint" style="margin-bottom:0.8rem">Les autres personnes qui ont participé au projet.</p>
                ${credits}
                <button class="cms-btn cms-btn--small" type="button" data-action="add-credit">+ Ajouter une personne</button>
            </section>

            <section class="cms-card">
                <h2>Lien vers la production</h2>
                <div class="cms-grid-2">
                    <label class="cms-field"><span>Adresse du lien</span><input type="text" inputmode="url" data-field="link_url" value="${esc(p.link.url)}" placeholder="https://..."></label>
                    <label class="cms-field"><span>Texte du bouton (facultatif)</span><input type="text" data-field="link_label" value="${esc(p.link.label)}" placeholder="Voir la production"></label>
                </div>
                <p class="cms-hint">Sans adresse, le bouton n'est pas affiché.</p>
            </section>

            <button class="cms-btn cms-btn--danger" type="button" data-action="delete-project">Supprimer ce projet</button>`;
    }

    function viewProjects() {
        const p = selected();
        return `
            <div class="cms-split">
                <aside class="cms-list" aria-label="Liste des projets">
                    <div class="cms-new">
                        <input class="cms-input" type="text" id="new-project-title" placeholder="Titre du nouveau projet" aria-label="Titre du nouveau projet">
                        <button class="cms-btn cms-btn--small" type="button" data-action="create-project">+ Créer</button>
                    </div>
                    <input class="cms-input cms-search" type="text" id="cms-search" placeholder="Rechercher un projet…" aria-label="Rechercher" value="${esc(ui.search)}">
                    <div id="cms-list-items">${listItems()}</div>
                    <p class="cms-hint">${plural(content.projects.length, 'projet', 'projets')} · l'ordre de cette liste est celui de la page « Mes projets ».</p>
                </aside>
                <section class="cms-editor">${p ? projectEditor(p) : '<h1>Projets</h1><p class="cms-lead">Créez un premier projet avec le champ à gauche.</p>'}</section>
            </div>`;
    }

    /* =====================================================
       VUE : PUBLIER
       ===================================================== */
    function publishInfo() {
        const issues = C.validateContent(content);
        const used = C.referencedPaths(content);
        return {
            errors: issues.filter(i => i.level === 'error'),
            warns: issues.filter(i => i.level === 'warn'),
            pending: [...used].filter(path => store.has(path)),
            orphans: store.keys().filter(path => !used.has(path))
        };
    }

    function viewPublish() {
        const info = publishInfo();
        const clean = C.cleanForExport(content);
        const hidden = clean.projects.filter(p => p.hidden).length;
        const rows = [['js/content.js', new Blob([C.serializeContent(content)]).size]]
            .concat(info.pending.map(path => [path, store.get(path).size]));
        const total = rows.reduce((n, r) => n + r[1], 0);
        const messages = info.errors.map(m => `<div class="cms-msg cms-msg--error"><strong>${esc(m.where)} :</strong> ${esc(m.message)}</div>`).join('') +
            info.warns.map(m => `<div class="cms-msg cms-msg--warn"><strong>${esc(m.where)} :</strong> ${esc(m.message)}</div>`).join('');

        return `
            <h1>Publier</h1>
            <p class="cms-lead">Vos modifications sont enregistrées dans ce navigateur (brouillon). Pour les mettre en ligne, téléchargez le pack ci-dessous
            et copiez son contenu dans le dossier de votre site.</p>

            <section class="cms-card">
                <h2>Résumé</h2>
                <ul class="cms-list-plain">
                    <li><strong>${clean.projects.length}</strong> projets (dont ${hidden} masqué${hidden > 1 ? 's' : ''})</li>
                    <li><strong>${clean.featured.length}</strong> projets à la une sur l'accueil</li>
                    <li><strong>${clean.roles.length}</strong> métiers dans le titre de l'accueil</li>
                    <li><strong>${clean.softwares.length}</strong> logiciels</li>
                </ul>
                ${messages || '<div class="cms-msg cms-msg--ok">Aucun problème détecté.</div>'}
            </section>

            <section class="cms-card">
                <h2>Contenu du pack</h2>
                <table class="cms-files">${rows.map(r => `<tr><td>${esc(r[0])}</td><td>${formatBytes(r[1])}</td></tr>`).join('')}
                <tr><td><strong>Total</strong></td><td><strong>${formatBytes(total)}</strong></td></tr></table>
                ${info.orphans.length ? `<p class="cms-hint" style="margin-top:0.6rem">${plural(info.orphans.length, 'fichier en attente n\'est', 'fichiers en attente ne sont')} plus utilisé${info.orphans.length > 1 ? 's' : ''} : ${info.orphans.length > 1 ? 'ils sont ignorés' : 'il est ignoré'}.</p>` : ''}
                <div class="cms-addbar" style="margin-top:1rem">
                    <button class="cms-btn cms-btn--primary" type="button" data-action="download-zip" ${info.errors.length ? 'disabled' : ''}>Télécharger le pack (ZIP)</button>
                    <button class="cms-btn" type="button" data-action="download-js" ${info.errors.length ? 'disabled' : ''}>Télécharger seulement content.js</button>
                </div>
                ${info.errors.length ? '<p class="cms-hint" style="margin-top:0.6rem">Corrigez d\'abord les erreurs ci-dessus.</p>' : ''}
            </section>

            <section class="cms-card">
                <h2>Comment mettre en ligne</h2>
                <ol class="cms-steps">
                    <li>Téléchargez le pack (ZIP) ci-dessus et décompressez-le : il contient un dossier <code>js/</code> et, s'il y a des nouvelles images, un dossier <code>images/</code>.</li>
                    <li>Copiez ces dossiers à la racine de votre site, en acceptant de <strong>remplacer</strong> les fichiers existants.</li>
                    <li>Vérifiez en local, puis publiez sur GitHub : <code>git add .</code> puis <code>git commit -m "Mise à jour du contenu"</code> puis <code>git push</code>.</li>
                    <li>Revenez ici et cliquez sur « J'ai publié » ci-dessous.</li>
                </ol>
            </section>

            <section class="cms-card">
                <h2>Après la publication</h2>
                <div class="cms-addbar">
                    <button class="cms-btn" type="button" data-action="mark-published">J'ai publié : vider les fichiers en attente</button>
                    <button class="cms-btn cms-btn--danger" type="button" data-action="reset-draft">Abandonner le brouillon (revenir au site publié)</button>
                </div>
            </section>`;
    }

    /* =====================================================
       AFFICHAGE
       ===================================================== */
    const views = { projects: viewProjects, featured: viewFeatured, roles: viewRoles, softwares: viewSoftwares, publish: viewPublish };

    function render() {
        const scroll = window.scrollY;
        nav.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('is-active', b.dataset.tab === ui.tab));
        main.innerHTML = views[ui.tab]();
        window.scrollTo(0, scroll);
        if (ui.focus) {
            const el = $(ui.focus, main);
            if (el) el.focus();
            ui.focus = null;
        }
        updateStatus();
    }

    /* =====================================================
       ACTIONS (clics)
       ===================================================== */
    const num = (el, key = 'index') => parseInt(el.dataset[key], 10);
    const dir = el => parseInt(el.dataset.dir, 10);

    const createProject = () => {
        const input = $('#new-project-title');
        const title = input.value.trim();
        if (!title) { toast('Donnez d\'abord un titre au projet.', true); input.focus(); return; }
        const id = C.uniqueSlug(title, new Set(content.projects.map(p => p.id)));
        const p = C.emptyProject(id);
        p.title = title;
        content.projects.unshift(p);
        ui.selectedId = id;
        ui.search = '';
        ui.focus = '[data-field="year"]';
        save();
        render();
        toast('Projet « ' + title + ' » créé. Il est en tête de liste.');
    };

    const actions = {
        /* ----- navigation / projets ----- */
        'select-project': el => { ui.selectedId = el.dataset.id; render(); },
        'create-project': createProject,

        'move-project': el => {
            const i = num(el);
            content.projects = C.moveItem(content.projects, i, i + dir(el));
            save(); render();
        },

        'delete-project': () => {
            const p = selected();
            if (!p || !confirm('Supprimer le projet « ' + (p.title || 'Sans titre') + ' » ? Cette action est définitive.')) return;
            const index = content.projects.indexOf(p);
            content.projects.splice(index, 1);
            content.featured = content.featured.filter(id => id !== p.id);
            const next = content.projects[Math.min(index, content.projects.length - 1)];
            ui.selectedId = next ? next.id : null;
            gc(); save(); render();
            toast('Projet supprimé.');
        },

        /* ----- miniature ----- */
        'pick-thumbnail': async () => {
            const p = selected();
            const [file] = await pickFiles();
            if (!file || !p) return;
            try {
                p.thumbnail = await saveImage(file, projectDir(p), 1400, 'miniature');
                gc(); save(); render();
            } catch (error) { toast(error.message, true); }
        },
        'remove-thumbnail': () => { selected().thumbnail = ''; gc(); save(); render(); },

        /* ----- blocs multimédias ----- */
        'add-block': el => {
            const p = selected();
            const type = el.dataset.type;
            p.media.push(type === 'image' ? { type, src: '', alt: '' } : type === 'video' ? { type, url: '' } : { type, images: [] });
            ui.focus = type === 'video' ? '[data-block-index="' + (p.media.length - 1) + '"]' : null;
            save(); render();
        },
        'remove-block': el => { selected().media.splice(num(el), 1); gc(); save(); render(); },
        'move-block': el => {
            const p = selected();
            const i = num(el);
            p.media = C.moveItem(p.media, i, i + dir(el));
            save(); render();
        },
        'pick-block-image': async el => {
            const p = selected();
            const block = p.media[num(el)];
            const [file] = await pickFiles();
            if (!file || !block) return;
            try {
                block.src = await saveImage(file, projectDir(p), 2400);
                gc(); save(); render();
            } catch (error) { toast(error.message, true); }
        },
        'gallery-add': async el => {
            const p = selected();
            const block = p.media[num(el)];
            const files = await pickFiles({ multiple: true });
            if (!files.length || !block) return;
            let added = 0;
            for (const file of files) {
                try {
                    block.images.push({ src: await saveImage(file, projectDir(p), 2400), alt: '' });
                    added++;
                } catch (error) { toast(error.message, true); }
            }
            save(); render();
            if (added) toast(plural(added, 'photo ajoutée', 'photos ajoutées') + '.');
        },
        'gallery-remove': el => { selected().media[num(el)].images.splice(num(el, 'image'), 1); gc(); save(); render(); },
        'gallery-move': el => {
            const block = selected().media[num(el)];
            const k = num(el, 'image');
            block.images = C.moveItem(block.images, k, k + dir(el));
            save(); render();
        },

        /* ----- informations techniques, crédits ----- */
        'toggle-software': el => {
            const list = selected().tech.softwares;
            const i = list.indexOf(el.dataset.id);
            if (i >= 0) list.splice(i, 1); else list.push(el.dataset.id);
            el.classList.toggle('is-on', i < 0);
            el.setAttribute('aria-pressed', String(i < 0));
            save();
        },
        'add-credit': () => {
            const p = selected();
            p.credits.push({ name: '', role: '', url: '' });
            ui.focus = '[data-credit-index="' + (p.credits.length - 1) + '"][data-credit-field="name"]';
            save(); render();
        },
        'remove-credit': el => { selected().credits.splice(num(el), 1); save(); render(); },

        /* ----- métiers ----- */
        'add-role': () => {
            content.roles.push('');
            ui.focus = '[data-role-index="' + (content.roles.length - 1) + '"]';
            save(); render();
        },
        'remove-role': el => { content.roles.splice(num(el), 1); save(); render(); },
        'move-role': el => {
            const i = num(el);
            content.roles = C.moveItem(content.roles, i, i + dir(el));
            save(); render();
        },

        /* ----- projets à la une ----- */
        'add-featured': () => {
            const id = $('#featured-add').value;
            if (!id || content.featured.includes(id)) return;
            content.featured.push(id);
            save(); render();
        },
        'remove-featured': el => { content.featured.splice(num(el), 1); save(); render(); },
        'move-featured': el => {
            const i = num(el);
            content.featured = C.moveItem(content.featured, i, i + dir(el));
            save(); render();
        },

        /* ----- logiciels ----- */
        'add-software': async () => {
            const nameInput = $('#new-soft-name');
            const name = nameInput.value.trim();
            if (!name) { toast('Saisissez d\'abord le nom du logiciel.', true); nameInput.focus(); return; }
            const [file] = await pickFiles({ accept: 'image/svg+xml,image/png,image/webp,image/jpeg' });
            if (!file) return;
            try {
                const id = C.uniqueSlug(name, new Set(content.softwares.map(s => s.id)));
                const path = await saveImage(file, 'images/logo_softwares/', 512, id);
                content.softwares.push({ id, name, file: path });
                save(); render();
                toast('« ' + name + ' » ajouté.');
            } catch (error) { toast(error.message, true); }
        },
        'replace-software': async el => {
            const s = content.softwares[num(el)];
            const [file] = await pickFiles({ accept: 'image/svg+xml,image/png,image/webp,image/jpeg' });
            if (!file || !s) return;
            try {
                s.file = await saveImage(file, 'images/logo_softwares/', 512, s.id);
                gc(); save(); render();
            } catch (error) { toast(error.message, true); }
        },
        'remove-software': el => {
            const s = content.softwares[num(el)];
            if (!s || !confirm('Retirer « ' + s.name + ' » de la bibliothèque ? Il sera aussi décoché dans les projets.')) return;
            content.softwares.splice(num(el), 1);
            content.projects.forEach(p => { p.tech.softwares = p.tech.softwares.filter(id => id !== s.id); });
            gc(); save(); render();
        },
        'move-software': el => {
            const i = num(el);
            content.softwares = C.moveItem(content.softwares, i, i + dir(el));
            save(); render();
        },

        /* ----- publication ----- */
        'download-js': () => {
            download(new Blob([C.serializeContent(content)], { type: 'text/javascript' }), 'content.js');
            toast('content.js téléchargé : à placer dans le dossier js/ du site.');
        },
        'download-zip': async () => {
            const info = publishInfo();
            if (info.errors.length) { toast('Corrigez d\'abord les erreurs.', true); return; }
            try {
                const encoder = new TextEncoder();
                const files = [{ path: 'js/content.js', data: encoder.encode(C.serializeContent(content)) }];
                for (const path of info.pending) {
                    files.push({ path, data: new Uint8Array(await store.get(path).arrayBuffer()) });
                }
                download(new Blob([C.buildZip(files)], { type: 'application/zip' }), 'arrowbaz-mise-a-jour-' + stamp() + '.zip');
                toast('Pack téléchargé (' + plural(files.length, 'fichier', 'fichiers') + ').');
            } catch (error) { toast('Échec de la création du pack : ' + error.message, true); }
        },
        'mark-published': () => {
            if (!confirm('Confirmez-vous avoir publié le pack sur le site ? Les images en attente seront retirées de ce navigateur.')) return;
            published = clone(content);
            store.clear();
            save(); render();
            toast('Parfait : le brouillon correspond maintenant au site publié.');
        },
        'reset-draft': () => {
            if (!confirm('Abandonner toutes les modifications non publiées et revenir à la version du site ?')) return;
            try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* ignoré */ }
            content = clone(published);
            store.clear();
            ui.selectedId = content.projects.length ? content.projects[0].id : null;
            updateStatus(); render();
            toast('Brouillon abandonné.');
        }
    };

    // Une image introuvable (fichier pas encore en ligne, par exemple) reste un cadre gris au lieu d'une icône cassée
    main.addEventListener('error', event => {
        if (event.target instanceof HTMLImageElement) event.target.style.visibility = 'hidden';
    }, true);

    main.addEventListener('click', event => {
        const el = event.target instanceof Element ? event.target.closest('[data-action]') : null;
        if (!el || !main.contains(el) || el.disabled) return;
        const action = actions[el.dataset.action];
        if (action) action(el, event);
    });

    main.addEventListener('keydown', event => {
        if (event.key === 'Enter' && event.target.id === 'new-project-title') { event.preventDefault(); createProject(); return; }
        if (event.key === 'Enter' && event.target.id === 'new-soft-name') { event.preventDefault(); actions['add-software'](); return; }
        const item = event.target instanceof Element && event.target.matches('[data-action="select-project"]') ? event.target : null;
        if (item && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); actions['select-project'](item); }
    });

    /* =====================================================
       SAISIE (champs de texte) : on met à jour sans recréer la page
       ===================================================== */
    main.addEventListener('input', event => {
        const el = event.target;
        const p = selected();

        if (el.id === 'cms-search') {
            ui.search = el.value;
            $('#cms-list-items').innerHTML = listItems();
            return;
        }

        if (el.dataset.field && p) {
            const value = el.value;
            switch (el.dataset.field) {
                case 'hardware': p.tech.hardware = value.split('\n'); break;
                case 'link_url': p.link.url = value; break;
                case 'link_label': p.link.label = value; break;
                case 'hidden': return; // géré dans « change »
                default: p[el.dataset.field] = value;
            }
            if (el.dataset.field === 'title') {
                const label = $('[data-list-title="' + CSS.escape(p.id) + '"]', main);
                if (label) label.textContent = value || 'Sans titre';
                const heading = $('.cms-editor h1', main);
                if (heading) heading.textContent = value || 'Sans titre';
            }
            save();
            return;
        }

        if (el.dataset.roleIndex !== undefined) { content.roles[parseInt(el.dataset.roleIndex, 10)] = el.value; save(); return; }
        if (el.dataset.softIndex !== undefined) { content.softwares[parseInt(el.dataset.softIndex, 10)].name = el.value; save(); return; }

        if (el.dataset.creditIndex !== undefined && p) {
            p.credits[parseInt(el.dataset.creditIndex, 10)][el.dataset.creditField] = el.value;
            save();
            return;
        }

        if (el.dataset.blockIndex !== undefined && p) {
            const i = parseInt(el.dataset.blockIndex, 10);
            const block = p.media[i];
            block[el.dataset.blockField] = el.value;
            if (el.dataset.blockField === 'url') {
                const status = $('[data-video-status="' + i + '"]', main);
                if (status) status.textContent = videoStatus(el.value);
            }
            save();
        }
    });

    main.addEventListener('change', event => {
        const el = event.target;
        const p = selected();
        if (!p) return;

        if (el.dataset.cat) {
            p.categories = C.CATEGORY_IDS.filter(id => id === el.dataset.cat ? el.checked : p.categories.includes(id));
            const meta = $('.cms-list-item.is-selected .cms-list-meta', main);
            if (meta) meta.firstChild.textContent = [p.year, p.categories.map(categoryLabel).join(', ')].filter(Boolean).join(' · ');
            save();
        } else if (el.dataset.field === 'hidden') {
            p.hidden = el.checked;
            save();
            $('#cms-list-items', main).innerHTML = listItems();
        }
    });

    /* =====================================================
       NAVIGATION ET DÉMARRAGE
       ===================================================== */
    document.addEventListener('click', event => {
        const el = event.target instanceof Element ? event.target.closest('[data-tab], [data-goto]') : null;
        if (!el) return;
        ui.tab = el.dataset.tab || el.dataset.goto;
        render();
        window.scrollTo(0, 0);
    });

    (async () => {
        await store.init();
        gc();
        render();
    })();
})();
