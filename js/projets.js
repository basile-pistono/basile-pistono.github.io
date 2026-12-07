// Page Mes projets : grille filtrable
// Les projets viennent du CMS (js/content.js, via js/data.js) : ordre = celui du CMS, projets masqués exclus.
//
// Lien direct vers un filtre : projets.html?cat=graphic-design
// (catégories : graphic-design, motion-design, video, photo, music)

(() => {
    'use strict';

    const grid = document.getElementById('projects-grid');
    if (!grid || !window.SiteData) return;

    const buttons = document.querySelectorAll('.filter-btn');
    let currentFilter = 'all';
    let renderId = 0; // évite qu'un ancien affichage écrase un clic plus récent

    // Libellés affichés sous chaque projet (traduits via js/i18n.js : clés "cat.xxx")
    const CATEGORY_LABELS = {
        'video': 'Video',
        'graphic-design': 'Graphisme',
        'motion-design': 'Motion design · VFX',
        'photo': 'Photo',
        'music': 'Musique/son',
        '3d': '3D'
    };
    const tr = (key, fallback) => (window.I18N ? window.I18N.t(key, fallback) : fallback);
    const categoryLabel = category => tr('cat.' + category, CATEGORY_LABELS[category] || category);
    const subtitle = project => project.categories.map(categoryLabel).join(' · ');

    const escapeHtml = text => String(text)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    // Filtre par catégorie, dans l'ordre défini dans le CMS
    const getProjects = filter => {
        const list = window.SiteData.visibleProjects();
        return filter === 'all' ? list : list.filter(p => p.categories.includes(filter));
    };

    const card = project => `
        <a class="project-card" data-id="${escapeHtml(project.id)}" href="${escapeHtml(window.SiteData.projectUrl(project.id))}">
            <div class="project-image">
                <img src="${escapeHtml(project.thumbnail)}" alt="${escapeHtml(project.title)}" loading="lazy" onerror="this.remove()">
            </div>
            <div class="project-info">
                <h3 class="project-title">${escapeHtml(project.title)}</h3>
                <p class="project-type">${escapeHtml(subtitle(project))}</p>
            </div>
        </a>`;

    const render = () => {
        const id = ++renderId;
        grid.style.opacity = '0';

        setTimeout(() => {
            if (id !== renderId) return;
            grid.innerHTML = getProjects(currentFilter).map(card).join('');

            setTimeout(() => {
                if (id !== renderId) return;
                grid.style.opacity = '1';
                grid.querySelectorAll('.project-card').forEach((el, i) => {
                    setTimeout(() => el.classList.add('fade-in'), i * 50);
                });
            }, 50);
        }, 300);
    };

    buttons.forEach(btn => btn.addEventListener('click', () => {
        buttons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.category;
        render();
    }));

    // Arrivée depuis un lien "projets.html?cat=..." (ex. page Mes services) : filtre présélectionné
    const wanted = new URLSearchParams(window.location.search).get('cat');
    const preselected = [...buttons].find(b => b.dataset.category === wanted);
    if (preselected) {
        currentFilter = wanted;
        buttons.forEach(b => b.classList.toggle('active', b === preselected));
    }

    // Changement de langue (js/i18n.js) : on réaffiche les cartes avec les libellés traduits
    document.addEventListener('arrowbaz:languagechange', render);

    render();
})();
