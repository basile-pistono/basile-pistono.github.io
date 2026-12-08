// Page d'un projet : projet.html?id=identifiant
// Le contenu vient du CMS (js/content.js, via js/data.js). Une seule page pour tous les projets.

(() => {
    'use strict';

    const CATEGORY_LABELS = {
        'video': 'Video', 'graphic-design': 'Graphisme', 'motion-design': 'Motion design · VFX',
        'photo': 'Photo', 'music': 'Musique/son', '3d': '3D'
    };

    /* =====================================================
       RENDU (fonction pure : renvoie le HTML du projet)
       ctx = { t(clé, texteFrançais), pick(fr, en), data: SiteData }
       ===================================================== */
    const renderMedia = (m, project, ctx) => {
        const { t, data } = ctx;
        const E = data.esc;

        if (m.type === 'image') {
            return `<figure class="project-media"><img src="${E(m.src)}" alt="${E(m.alt || project.title)}" loading="lazy" onerror="this.closest('figure').remove()"></figure>`;
        }

        if (m.type === 'video') {
            const video = data.videoEmbed(m.url);
            if (!video) {
                const href = data.safeUrl(m.url);
                return href ? `<p class="project-media-link"><a class="btn" href="${E(href)}" target="_blank" rel="noopener">${E(t('projet.video', 'Voir la vidéo'))}</a></p>` : '';
            }
            if (video.kind === 'iframe') {
                const label = t('projet.watch', 'Regarder sur') + ' ' + video.provider;
                const external = `<a href="${E(video.watch)}" target="_blank" rel="noopener">`;

                // Page ouverte par double-clic (file://) : aucun "Referer" n'est envoyé, donc YouTube refuse la lecture
                // intégrée (erreur 153). On affiche l'aperçu + un bouton qui ouvre la vidéo sur YouTube.
                if (ctx.isFile && video.provider === 'YouTube') {
                    return `<div class="project-video"><div class="video-embed video-embed--local">` +
                        `<img src="${E(video.thumb)}" alt="" loading="lazy" onerror="this.remove()">` +
                        `<div class="video-embed__overlay"><a class="btn" href="${E(video.watch)}" target="_blank" rel="noopener">${E(label)} ↗</a>` +
                        `<p>${E(t('projet.localnote', 'Aperçu en local : YouTube ne lit pas les vidéos intégrées quand la page est ouverte par double-clic (erreur 153). Elle fonctionnera sur le site en ligne ou via un serveur local.'))}</p></div></div></div>`;
                }

                return `<div class="project-video"><div class="video-embed"><iframe src="${E(video.src)}" title="${E(project.title)} - ${E(video.provider)}" loading="lazy" ` +
                    `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen ` +
                    `referrerpolicy="strict-origin-when-cross-origin"></iframe></div>` +
                    `<p class="video-source">${external}${E(label)} ↗</a></p></div>`;
            }
            return `<div class="video-embed"><video src="${E(video.src)}" controls preload="metadata" playsinline></video></div>`;
        }

        if (m.type === 'gallery') {
            const items = m.images.filter(i => i.src).map(i =>
                `<button class="project-gallery__item" type="button" data-lightbox data-src="${E(i.src)}" data-alt="${E(i.alt || project.title)}" aria-label="${E(t('lightbox.open', 'Agrandir la photo'))}">` +
                `<img src="${E(i.src)}" alt="${E(i.alt || project.title)}" loading="lazy" onerror="this.closest('button').remove()"></button>`).join('');
            return items ? `<div class="project-gallery" role="group" aria-label="${E(t('projet.gallery', 'Galerie photo'))}">${items}</div>` : '';
        }
        return '';
    };

    const renderProject = (project, ctx) => {
        const { t, pick, data } = ctx;
        const E = data.esc;

        const categories = project.categories.map(c => t('cat.' + c, CATEGORY_LABELS[c] || c)).join(' · ');
        const role = pick(project.role, project.role_en);
        const description = pick(project.description, project.description_en);

        const meta = [];
        if (role) meta.push(`<div class="project-meta__item"><dt>${E(t('projet.role', 'Rôle'))}</dt><dd>${E(role)}</dd></div>`);
        if (project.year) meta.push(`<div class="project-meta__item"><dt>${E(t('projet.year', 'Année'))}</dt><dd>${E(project.year)}</dd></div>`);

        const media = project.media.map(m => renderMedia(m, project, ctx)).join('');
        const text = data.formatText(description);

        // Informations techniques : logiciels, matériel et crédits réunis dans un seul rectangle centré
        const softwares = project.tech.softwares.map(id => data.softwareById(id)).filter(Boolean);
        const hardware = project.tech.hardware.filter(Boolean);
        const people = project.credits;
        const hasTech = softwares.length > 0 || hardware.length > 0;
        let tech = '';
        if (hasTech || people.length) {
            const column = (title, list) => `<div class="project-tech__col">${title ? `<h3>${E(title)}</h3>` : ''}${list}</div>`;

            const soft = softwares.length
                ? column(t('projet.software', 'Logiciels'), '<ul class="tech-software">' +
                    softwares.map(s => `<li><img src="${E(s.file)}" alt="" loading="lazy" onerror="this.remove()"><span>${E(s.name)}</span></li>`).join('') + '</ul>')
                : '';

            const hard = hardware.length
                ? column(t('projet.hardware', 'Matériel'), '<ul class="tech-hardware">' + hardware.map(h => `<li>${E(h)}</li>`).join('') + '</ul>')
                : '';

            // Au-delà de 4 personnes, les crédits passent sur deux colonnes pour garder un rectangle compact
            const credits = people.length
                ? column(hasTech ? t('projet.credits', 'Crédits') : '', `<ul class="tech-credits${people.length > 4 ? ' tech-credits--two' : ''}">` +
                    people.map(c => {
                        const href = data.safeUrl(c.url);
                        const name = href ? `<a href="${E(href)}" target="_blank" rel="noopener">${E(c.name)}</a>` : E(c.name);
                        return `<li><strong>${name}</strong>${c.role ? '<span>' + E(c.role) + '</span>' : ''}</li>`;
                    }).join('') + '</ul>')
                : '';

            // Sans logiciel ni matériel, le rectangle s'intitule simplement « Crédits »
            const heading = hasTech ? t('projet.tech', 'Informations techniques') : t('projet.credits', 'Crédits');
            tech = `<section class="project-tech" aria-labelledby="tech-title"><h2 id="tech-title">${E(heading)}</h2><div class="project-tech__grid">${soft}${hard}${credits}</div></section>`;
        }

        // Bouton vers la production
        const link = data.safeUrl(project.link.url);
        const cta = link
            ? `<div class="project-cta"><a class="btn" href="${E(link)}" target="_blank" rel="noopener">${E(project.link.label || t('projet.production', 'Voir la production'))}</a></div>`
            : '';

        // Projet précédent / suivant
        const { prev, next } = data.neighbors(project.id);
        const nav = (prev || next)
            ? '<nav class="project-nav" aria-label="' + E(t('projet.others', 'Autres projets')) + '">' +
              (prev ? `<a href="${E(data.projectUrl(prev.id))}"><span class="project-nav__label">← ${E(t('projet.prev', 'Projet précédent'))}</span><span class="project-nav__title">${E(prev.title)}</span></a>` : '<span></span>') +
              (next ? `<a class="project-nav__next" href="${E(data.projectUrl(next.id))}"><span class="project-nav__label">${E(t('projet.next', 'Projet suivant'))} →</span><span class="project-nav__title">${E(next.title)}</span></a>` : '') +
              '</nav>'
            : '';

        return `
        <section class="page-title page-title--project">
            <h1>${E(project.title)}</h1>
            ${categories ? `<p class="page-title__sub">${E(categories)}</p>` : ''}
        </section>
        <article class="project">
            ${meta.length ? `<dl class="project-meta">${meta.join('')}</dl>` : ''}
            ${media ? `<div class="project-medias">${media}</div>` : ''}
            ${text ? `<div class="project-text">${text}</div>` : ''}
            ${tech}
            ${cta}
            ${nav}
        </article>`;
    };

    const renderNotFound = ctx => {
        const { t, data } = ctx;
        const E = data.esc;
        return `
        <section class="page-title page-title--project">
            <h1>${E(t('projet.notfound.title', 'Projet introuvable'))}</h1>
            <p class="page-title__sub">${E(t('projet.notfound.text', 'Ce projet n\'existe pas ou n\'est plus en ligne.'))}</p>
        </section>
        <div class="project-cta project-cta--solo"><a class="btn" href="projets.html">${E(t('projet.back', 'Voir tous les projets'))}</a></div>`;
    };

    window.ProjetPage = { renderProject, renderNotFound };

    /* =====================================================
       AFFICHAGE
       ===================================================== */
    const root = document.getElementById('project-root');
    if (!root || !window.SiteData) return;

    const data = window.SiteData;
    const ctx = {
        data,
        isFile: window.location.protocol === 'file:',
        t: (key, fallback) => (window.I18N ? window.I18N.t(key, fallback) : fallback),
        pick: (fr, en) => data.pick(fr, en)
    };

    const id = new URLSearchParams(window.location.search).get('id');

    const render = () => {
        const project = id ? data.projectById(id) : null;
        if (project) {
            root.innerHTML = renderProject(project, ctx);
            document.title = project.title + ' - ArrowBAZ';
            const meta = document.querySelector('meta[name="description"]');
            const text = ctx.pick(project.description, project.description_en).replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
            if (meta && text) meta.setAttribute('content', text.slice(0, 155));
        } else {
            root.innerHTML = renderNotFound(ctx);
            document.title = ctx.t('projet.notfound.title', 'Projet introuvable') + ' - ArrowBAZ';
        }
    };

    /* ---------- Galerie : agrandissement des photos ---------- */
    const lightbox = document.createElement('div');
    lightbox.className = 'lightbox';
    lightbox.hidden = true;
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.innerHTML =
        '<button class="lightbox__close" type="button" data-lb="close" aria-label="Fermer">×</button>' +
        '<button class="lightbox__prev" type="button" data-lb="prev" aria-label="Photo précédente">‹</button>' +
        '<img class="lightbox__img" alt="">' +
        '<button class="lightbox__next" type="button" data-lb="next" aria-label="Photo suivante">›</button>';
    document.body.appendChild(lightbox);

    const lbImg = lightbox.querySelector('.lightbox__img');
    let items = [];
    let index = 0;

    const show = i => {
        index = (i + items.length) % items.length;
        lbImg.src = items[index].dataset.src;
        lbImg.alt = items[index].dataset.alt || '';
        lightbox.classList.toggle('lightbox--single', items.length < 2);
    };
    const open = (button) => {
        items = [...button.closest('.project-gallery').querySelectorAll('[data-lightbox]')];
        show(items.indexOf(button));
        lightbox.hidden = false;
        document.documentElement.classList.add('lightbox-open');
        lightbox.querySelector('.lightbox__close').focus();
    };
    const close = () => {
        lightbox.hidden = true;
        lbImg.removeAttribute('src');
        document.documentElement.classList.remove('lightbox-open');
    };

    root.addEventListener('click', e => {
        const button = e.target instanceof Element ? e.target.closest('[data-lightbox]') : null;
        if (button) open(button);
    });
    lightbox.addEventListener('click', e => {
        const action = e.target instanceof Element ? e.target.dataset.lb : null;
        if (action === 'close' || e.target === lightbox) close();
        else if (action === 'prev') show(index - 1);
        else if (action === 'next') show(index + 1);
    });
    document.addEventListener('keydown', e => {
        if (lightbox.hidden) return;
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowLeft') show(index - 1);
        else if (e.key === 'ArrowRight') show(index + 1);
    });

    document.addEventListener('arrowbaz:languagechange', () => { if (lightbox.hidden) render(); });
    render();
})();
