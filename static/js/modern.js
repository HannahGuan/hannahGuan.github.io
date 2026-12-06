// Turn "**Title** | dates | place" paragraphs into two-column entries
function enhanceEntries(container) {
    const datePattern = /\b(Present|(19|20)\d{2})\b/;
    container.querySelectorAll(':scope > p').forEach(p => {
        const parts = p.innerHTML.split(' | ').map(part => part.trim());
        if (parts.length < 2 || !parts[0].startsWith('<strong>')) return;

        const dateIndex = parts.findIndex((part, i) => i > 0 && !part.includes('<a') && datePattern.test(part));
        const meta = parts.filter((_, i) => i !== 0 && i !== dateIndex);

        const entry = document.createElement('div');
        entry.className = 'entry';
        entry.innerHTML =
            `<div class="entry-title">${parts[0]}</div>` +
            (dateIndex > 0 ? `<div class="entry-date">${parts[dateIndex]}</div>` : '') +
            (meta.length ? `<div class="entry-meta">${meta.join(' · ')}</div>` : '');
        p.replaceWith(entry);
    });
}

// Restructure each citation as title / authors / venue tag + link
function enhancePublications(container) {
    const list = container.querySelector('ul');
    if (!list) return;
    list.classList.add('pub-list');

    list.querySelectorAll(':scope > li').forEach(li => {
        const link = li.querySelector('a');
        const titleEl = li.querySelector('em');
        const strongs = [...li.querySelectorAll('strong')];
        const html = li.innerHTML;
        let title, authors, venue, venueFull = '';

        if (titleEl) {
            const venueEl = strongs.filter(s => !s.textContent.trim().startsWith('Guan')).pop();
            const yearMatch = html.slice(0, html.indexOf('<em>')).match(/\((\d{4})\)\.?\s*$/);
            title = titleEl.innerHTML.replace(/\.$/, '');
            authors = html.slice(0, html.indexOf('<em>')).replace(/\s*\(\d{4}\)\.?\s*$/, '');
            const venueText = venueEl ? venueEl.textContent.trim() : '';
            const abbreviation = venueText.match(/^(.*)\(([^)]+)\)$/);
            if (abbreviation) {
                venue = abbreviation[2];
                venueFull = abbreviation[1].trim();
            } else {
                venue = [venueText, yearMatch && yearMatch[1]].filter(Boolean).join(' ');
            }
        } else if (strongs.length) {
            // Entries without an italic title, e.g. a thesis: "**Author. Label:** Title"
            const label = strongs[0].textContent.trim();
            const split = label.match(/^(Guan, R\.)\s*(.*?):?$/);
            authors = `<strong>${split ? split[1] : label}</strong>`;
            venue = split ? split[2] : '';
            const clone = li.cloneNode(true);
            clone.querySelectorAll('strong, a').forEach(el => el.remove());
            title = clone.textContent.replace(/\[\s*\]/g, '').trim().replace(/\.$/, '');
        } else {
            return;
        }

        li.innerHTML =
            `<div class="pub-title">${title}</div>` +
            `<div class="pub-authors">${authors}</div>` +
            `<div class="pub-meta">` +
            (venue ? `<span class="pub-venue">${venue}</span>` : '') +
            (venueFull ? `<span class="pub-venue-full">${venueFull}</span>` : '') +
            (link ? `<a class="pub-link" href="${link.getAttribute('href')}" target="_blank" rel="noopener">Paper →</a>` : '') +
            `</div>`;
    });
}

// Modern Academic Website JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Mobile Navigation Toggle
    const navToggle = document.querySelector('.nav-toggle');
    const navMenu = document.querySelector('.nav-menu');

    if (navToggle) {
        navToggle.addEventListener('click', function() {
            navMenu.classList.toggle('active');
        });
    }

    // Close mobile menu when clicking a link
    const navLinks = document.querySelectorAll('.nav-menu a');
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            navMenu.classList.remove('active');
        });
    });

    // Close mobile menu when clicking outside
    document.addEventListener('click', function(event) {
        const isClickInside = navToggle?.contains(event.target) || navMenu?.contains(event.target);
        if (!isClickInside && navMenu?.classList.contains('active')) {
            navMenu.classList.remove('active');
        }
    });

    // Load Markdown Content (index page only - marked.js isn't loaded elsewhere)
    const sections = typeof marked === 'undefined' ? [] :
        ['about', 'education', 'experience', 'teaching', 'publications'];

    if (sections.length) {
        marked.setOptions({
            breaks: true,
            gfm: true
        });
    }

    const contentLoads = sections.map(section => {
        const contentElement = document.getElementById(`${section}-content`);
        if (!contentElement) return Promise.resolve();

        return fetch(`contents/${section}.md`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`Failed to load ${section}.md`);
                }
                return response.text();
            })
            .then(markdown => {
                contentElement.innerHTML = marked.parse(markdown);
                if (section === 'publications') {
                    enhancePublications(contentElement);
                } else if (section !== 'about') {
                    enhanceEntries(contentElement);
                }
            })
            .catch(error => {
                console.error(`Error loading ${section}:`, error);
                contentElement.innerHTML = '<p>Content coming soon...</p>';
            });
    });

    // The sections above load after the browser has already jumped to a #hash,
    // which shifts the layout - re-align once everything is in place.
    if (contentLoads.length && window.location.hash.length > 1) {
        Promise.all(contentLoads).then(() => {
            let target = null;
            try {
                target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
            } catch {
                return;
            }
            if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
        });
    }

    // Smooth scroll offset for fixed navbar
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
            const hash = this.getAttribute('href');
            let id;
            try {
                id = decodeURIComponent(hash.slice(1));
            } catch {
                return;
            }
            const target = document.getElementById(id);
            if (target) {
                e.preventDefault();
                if (window.location.hash !== hash) {
                    history.pushState(null, '', hash);
                }
                const navbarHeight = document.querySelector('.navbar')?.offsetHeight || 0;
                const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - navbarHeight - 20;
                window.scrollTo({
                    top: targetPosition,
                    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
                });
            }
        });
    });

    // Add scroll effect to navbar
    let lastScroll = 0;
    const navbar = document.querySelector('.navbar');

    window.addEventListener('scroll', function() {
        const currentScroll = window.pageYOffset;

        if (currentScroll > 100) {
            navbar.style.boxShadow = '0 2px 15px rgba(0, 0, 0, 0.1)';
        } else {
            navbar.style.boxShadow = '0 2px 10px rgba(0, 0, 0, 0.05)';
        }

        lastScroll = currentScroll;
    });
});
