// Page d'accueil ArrowBAZ (le reste est dans js/layout.js et js/site.js)
// Dépend de js/content.js et js/data.js (contenu géré par le CMS : admin.html) chargés avant ce fichier.

(() => {
    'use strict';

    /* ---------------------------------------------
       1. Métiers qui défilent dans le titre
       --------------------------------------------- */
    // Les métiers se gèrent dans le CMS (admin.html, onglet « Métiers »)
    const ROLES = window.SiteData ? window.SiteData.roles() : ['Art Director'];
    const ROLE_INTERVAL_MS = 3000; // ← change le rythme ici (en millisecondes)

    const wheel = document.getElementById('role-wheel');

    if (wheel) {
        const items = ROLES.map(label => {
            const el = document.createElement('span');
            el.className = 'role';
            el.textContent = label;
            wheel.appendChild(el);
            return el;
        });

        let current = 0;

        const layout = () => {
            const n = items.length;
            items.forEach((el, i) => {
                // décalage par rapport au métier affiché : -2 .. 3
                const offset = ((i - current + n + 2) % n) - 2;
                el.style.setProperty('--o', offset);
                el.classList.toggle('is-current', offset === 0);
                el.classList.toggle('is-near', Math.abs(offset) === 1);
                el.setAttribute('aria-hidden', offset === 0 ? 'false' : 'true');
            });
        };

        // Largeur de la roue = métier le plus long (en em, donc elle suit la taille du titre)
        const sizeWheel = () => {
            const widest = Math.max(...items.map(el => el.offsetWidth));
            const fontSize = parseFloat(getComputedStyle(wheel).fontSize);
            if (widest && fontSize) wheel.style.minWidth = (widest / fontSize) + 'em';
        };

        layout();
        sizeWheel();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(sizeWheel);

        setInterval(() => {
            current = (current + 1) % items.length;
            layout();
        }, ROLE_INTERVAL_MS);
    }


    /* ---------------------------------------------
       2. Vidéo d'accueil + bouton son (avec fondu)
       --------------------------------------------- */
    const video = document.getElementById('hero-video');
    const soundBtn = document.getElementById('sound-btn');

    // Texte traduit si js/i18n.js est chargé, sinon le français
    const tr = (key, fallback) => (window.I18N ? window.I18N.t(key, fallback) : fallback);

    if (video && soundBtn) {
        const FADE_IN_MS = 200;   // ← fondu d'entrée du son (très rapide)
        const FADE_OUT_MS = 500;  // ← fondu de sortie (un peu plus long)

        let soundOn = false;
        let fadeFrame = null;

        // Certains navigateurs (iPhone) ignorent le volume : dans ce cas, pas de fondu, simple marche/arrêt
        const canFade = (() => {
            const saved = video.volume;
            video.volume = 0.5;
            const ok = Math.abs(video.volume - 0.5) < 0.01;
            video.volume = saved;
            return ok;
        })();

        const refreshSound = () => {
            soundBtn.setAttribute('aria-pressed', String(soundOn));
            soundBtn.setAttribute('aria-label', soundOn ? tr('sound.off', 'Couper le son') : tr('sound.on', 'Activer le son'));
        };

        // Fait glisser le volume vers "target" en "duration" ms (courbe douce aux deux bouts)
        const fadeTo = (target, duration, onDone) => {
            if (fadeFrame !== null) cancelAnimationFrame(fadeFrame);
            fadeFrame = null;

            if (!canFade) {
                if (onDone) onDone();
                return;
            }

            const from = video.volume;
            const startTime = performance.now();

            const step = now => {
                const t = Math.min(1, (now - startTime) / duration);
                const eased = t * t * (3 - 2 * t);
                video.volume = Math.min(1, Math.max(0, from + (target - from) * eased));

                if (t < 1) {
                    fadeFrame = requestAnimationFrame(step);
                } else {
                    fadeFrame = null;
                    if (onDone) onDone();
                }
            };
            fadeFrame = requestAnimationFrame(step);
        };

        soundBtn.addEventListener('click', () => {
            soundOn = !soundOn;

            if (soundOn) {
                if (video.muted) {                // premier démarrage : on part de zéro pour éviter tout "claquement"
                    if (canFade) video.volume = 0;
                    video.muted = false;
                }
                video.play().catch(() => {});
                fadeTo(1, FADE_IN_MS);
            } else {
                // on coupe vraiment le son seulement une fois le fondu terminé
                fadeTo(0, FADE_OUT_MS, () => { if (!soundOn) video.muted = true; });
            }

            refreshSound();
        });

        // Icônes images/sound-on.svg et images/sound-off.svg absentes : on utilise l'icône de secours
        soundBtn.querySelectorAll('img').forEach(img => {
            const useFallback = () => soundBtn.classList.add('use-fallback');
            img.addEventListener('error', useFallback);
            if (img.complete && img.naturalWidth === 0) useFallback(); // erreur déjà survenue
        });

        // Pas de fichier vidéo : on masque le bouton son
        const source = video.querySelector('source');
        if (source) source.addEventListener('error', () => { soundBtn.hidden = true; });

        document.addEventListener('arrowbaz:languagechange', refreshSound); // libellé accessible traduit
        refreshSound();
    }


    /* ---------------------------------------------
       3. Galerie "En gros, je fais ça" (2 lignes qui défilent)
       --------------------------------------------- */
    const rows = document.querySelectorAll('[data-marquee]');

    // Les projets affichés ici se choisissent dans le CMS (onglet « Projets à la une »)
    const list = window.SiteData ? window.SiteData.featuredProjects() : [];

    if (rows.length && list.length) {

        // Formes alternées : étroit (portrait) / large (paysage), comme la maquette
        const SHAPES = [
            [1.5, 0.74, 1.5, 0.74, 1.5, 0.74, 1.5, 0.74],
            [0.74, 0.74, 1.5, 0.74, 1.5, 0.74, 1.5, 0.74]
        ];
        const PER_ROW = 8;

        const buildCard = (project, ratio, hidden) => {
            const a = document.createElement('a');
            a.className = 'work';
            a.href = window.SiteData.projectUrl(project.id);
            a.style.setProperty('--r', ratio);
            a.setAttribute('aria-label', project.title);
            if (hidden) { a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1; }

            const img = document.createElement('img');
            img.src = project.thumbnail;
            img.alt = '';
            img.loading = 'lazy';
            img.addEventListener('error', () => img.remove()); // reste le rectangle gris
            a.appendChild(img);
            return a;
        };

        rows.forEach((row, rowIndex) => {
            const start = rowIndex * PER_ROW;
            const shapes = SHAPES[rowIndex % SHAPES.length];

            // la séquence est écrite 2 fois pour une boucle sans coupure
            [false, true].forEach(isCopy => {
                shapes.forEach((ratio, i) => {
                    const project = list[(start + i) % list.length];
                    row.appendChild(buildCard(project, ratio, isCopy));
                });
            });
        });
    }

    /* ---------------------------------------------
       4. Bandeau des logiciels (logos qui défilent)
       --------------------------------------------- */

    // Les logos viennent du CMS (admin.html, onglet « Logiciels ») : ajout, retrait et ordre s'y règlent.
    const SOFTWARES = window.SiteData ? window.SiteData.softwares() : [];
    const SOFTWARE_SPEED = 40; // ← vitesse en pixels par seconde (comme avant : 0,2 px par image à 60 Hz)

    const softwareTrack = document.getElementById('software-track');

    if (softwareTrack && SOFTWARES.length) {
        const viewport = softwareTrack.parentElement;
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        let period = 0;     // largeur d'une série de logos (espace compris)
        let position = 0;
        let frameId = null;
        let last = 0;

        const makeItem = (software, hidden) => {
            const item = document.createElement('div');
            item.className = 'software-item';
            if (hidden) item.setAttribute('aria-hidden', 'true');

            const img = new Image();
            img.src = software.file;
            img.alt = hidden ? '' : software.name;
            img.addEventListener('error', () => {      // fichier absent : on affiche le nom
                const label = document.createElement('span');
                label.className = 'software-item__name';
                label.textContent = software.name;
                img.replaceWith(label);
            });
            item.appendChild(img);
            return item;
        };

        const addSet = hidden => SOFTWARES.forEach(s => softwareTrack.appendChild(makeItem(s, hidden)));

        // Construit assez de séries pour que le défilement ne laisse jamais de vide
        const build = () => {
            softwareTrack.textContent = '';
            addSet(false);
            addSet(true);

            const n = SOFTWARES.length;
            period = softwareTrack.children[n].offsetLeft - softwareTrack.children[0].offsetLeft;

            if (period > 0) {
                const sets = Math.max(3, Math.ceil(viewport.clientWidth / period) + 1);
                for (let i = 2; i < sets; i++) addSet(true);
                position = position % period;
            }
        };

        const tick = now => {
            const dt = Math.min(64, now - last || 16.7);
            last = now;

            position -= SOFTWARE_SPEED * dt / 1000;
            if (position <= -period) position += period; // retour invisible : la série suivante est identique

            softwareTrack.style.transform = 'translate3d(' + position.toFixed(2) + 'px,0,0)';
            frameId = requestAnimationFrame(tick);
        };

        const start = () => {
            if (frameId === null && !reduceMotion && period > 0) {
                last = performance.now();
                frameId = requestAnimationFrame(tick);
            }
        };

        const stop = () => {
            if (frameId !== null) { cancelAnimationFrame(frameId); frameId = null; }
        };

        build();

        // On n'anime que lorsque le bandeau est visible à l'écran
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(entries => entries.forEach(e => (e.isIntersecting ? start() : stop())))
                .observe(viewport);
        } else {
            start();
        }

        let resizeTimer = null;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(build, 150);
        });
    }
})();
