/* ============================================================
   SheetBoard Landing — Foundation Behaviors
   Phase 1:
     - Loading overlay
     - Theme toggle (light/dark) with localStorage + OS preference
     - Sticky navbar shadow on scroll
     - Mobile drawer (burger)
     - Smooth-scroll for anchor links + active section highlight
     - Scroll-to-top button
     - IntersectionObserver-based fade-in for [data-reveal]
   ============================================================ */
(function () {
  'use strict';

  const root  = document.documentElement;
  const body  = document.body;
  const STORAGE_KEY = 'sb-theme';

  // ---- Theme: prefer stored value, else OS preference ----------
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch (_) {}
  }
  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(STORAGE_KEY); } catch (_) {}
    if (saved === 'light' || saved === 'dark') {
      applyTheme(saved);
      return;
    }
    const prefersDark = window.matchMedia &&
                        window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(prefersDark ? 'dark' : 'light');
  }
  initTheme();

  // ---- Loading overlay: fade out once everything is ready ------
  function dismissLoader() {
    body.classList.add('is-loaded');
    // Remove from DOM after the transition so it can't trap focus
    setTimeout(() => {
      const el = document.getElementById('page-loader');
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }, 600);
  }
  if (document.readyState === 'complete') dismissLoader();
  else window.addEventListener('load', dismissLoader);

  // ---- Wait for DOM, then wire everything ----------------------
  document.addEventListener('DOMContentLoaded', function () {
    const nav        = document.getElementById('nav');
    const burger     = document.getElementById('nav-burger');
    const drawer     = document.getElementById('nav-drawer');
    const themeBtn   = document.getElementById('theme-toggle');
    const scrollTop  = document.getElementById('scroll-top');

    // ---- Theme toggle button ----------------------------------
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
      });
    }

    // ---- Sticky nav shadow -----------------------------------
    let lastScrolled = false;
    function onScroll() {
      const scrolled = window.scrollY > 8;
      if (scrolled !== lastScrolled) {
        nav.classList.toggle('is-scrolled', scrolled);
        lastScrolled = scrolled;
      }
      // Scroll-to-top visibility
      if (scrollTop) {
        scrollTop.classList.toggle('show', window.scrollY > 600);
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // ---- Mobile drawer ---------------------------------------
    function closeMenu() {
      body.classList.remove('menu-open');
      if (burger) burger.setAttribute('aria-expanded', 'false');
      if (drawer) drawer.setAttribute('aria-hidden', 'true');
    }
    function toggleMenu() {
      const open = !body.classList.contains('menu-open');
      body.classList.toggle('menu-open', open);
      if (burger) burger.setAttribute('aria-expanded', String(open));
      if (drawer) drawer.setAttribute('aria-hidden', String(!open));
    }
    if (burger) burger.addEventListener('click', toggleMenu);
    if (drawer) drawer.addEventListener('click', e => {
      if (e.target.tagName === 'A') closeMenu();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeMenu();
    });

    // ---- Smooth-scroll for in-page anchors -------------------
    const NAV_OFFSET = 80;
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href === '#' || href.length < 2) return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - NAV_OFFSET;
      window.scrollTo({ top, behavior: 'smooth' });
      closeMenu();
    });

    // ---- Scroll-to-top button --------------------------------
    if (scrollTop) {
      scrollTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // ---- Demo tabs (Overview / Charts / Data) ----------------
    const demoTabs  = document.querySelectorAll('.demo-tab');
    const demoPanes = document.querySelectorAll('.demo-pane');
    if (demoTabs.length) {
      demoTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          const target = tab.getAttribute('data-tab');
          demoTabs.forEach(t => t.classList.toggle('is-active', t === tab));
          demoPanes.forEach(p => p.classList.toggle('is-active', p.getAttribute('data-pane') === target));
        });
      });
    }

    // ---- Animated counters in the demo stats -----------------
    function animateCounter(el) {
      const target = parseFloat(el.getAttribute('data-counter'));
      if (isNaN(target)) return;
      const prefix = el.getAttribute('data-prefix') || '';
      const suffix = el.getAttribute('data-suffix') || '';
      const isInt  = Number.isInteger(target);
      const duration = 1200;
      const start = performance.now();
      function tick(now) {
        const t = Math.min((now - start) / duration, 1);
        // easeOutCubic
        const eased = 1 - Math.pow(1 - t, 3);
        const current = target * eased;
        const display = isInt
          ? Math.round(current).toLocaleString()
          : current.toFixed(1);
        el.textContent = prefix + display + suffix;
        if (t < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
    const counters = document.querySelectorAll('[data-counter]');
    if (counters.length && 'IntersectionObserver' in window) {
      const cio = new IntersectionObserver((entries) => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            animateCounter(e.target);
            cio.unobserve(e.target);
          }
        });
      }, { threshold: .35 });
      counters.forEach(c => cio.observe(c));
    }

    // ---- Pricing billing toggle (Monthly / Annual) -----------
    const billingWrap    = document.querySelector('.billing-toggle');
    const billingButtons = document.querySelectorAll('.bt-btn');
    if (billingWrap && billingButtons.length) {
      billingWrap.setAttribute('data-billing', 'monthly');
      billingButtons.forEach(btn => {
        btn.addEventListener('click', () => {
          const mode = btn.getAttribute('data-billing');
          billingWrap.setAttribute('data-billing', mode);
          billingButtons.forEach(b => b.classList.toggle('is-active', b === btn));

          // Swap any element that defines monthly/annual variants
          document.querySelectorAll('[data-monthly][data-annual]').forEach(el => {
            const val = el.getAttribute(mode === 'annual' ? 'data-annual' : 'data-monthly');
            // Numeric-looking values get the $ prefix back
            if (el.classList.contains('pc-amount')) el.textContent = '$' + val;
            else el.textContent = val;
          });
        });
      });
    }

    // ---- FAQ accordion (single-open behavior) ----------------
    const faqItems = document.querySelectorAll('.faq-item');
    if (faqItems.length) {
      faqItems.forEach(item => {
        item.addEventListener('toggle', () => {
          if (item.open) {
            faqItems.forEach(other => {
              if (other !== item && other.open) other.open = false;
            });
          }
        });
      });
    }

    // ---- Newsletter form (no-backend stub) -------------------
    const newsForm = document.getElementById('newsletter-form');
    const newsMsg  = document.getElementById('newsletter-msg');
    if (newsForm && newsMsg) {
      const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      newsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = newsForm.querySelector('input[type="email"]');
        const value = (input.value || '').trim();
        if (!EMAIL_RE.test(value)) {
          newsMsg.textContent = 'Please enter a valid email address.';
          newsMsg.classList.add('is-error');
          input.focus();
          return;
        }
        newsMsg.classList.remove('is-error');
        newsMsg.textContent = "You're on the list — check your inbox to confirm.";
        input.value = '';
      });
    }

    // ---- Reveal on scroll ------------------------------------
    const revealEls = document.querySelectorAll('[data-reveal]');
    if ('IntersectionObserver' in window && revealEls.length) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            // Stagger when many siblings reveal together
            const i = Array.prototype.indexOf.call(entry.target.parentNode.children, entry.target);
            entry.target.style.transitionDelay = Math.min(i * 60, 300) + 'ms';
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -10% 0px', threshold: .12 });
      revealEls.forEach(el => io.observe(el));
    } else {
      // Fallback: just show everything
      revealEls.forEach(el => el.classList.add('is-visible'));
    }
  });
})();
