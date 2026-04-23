/* ================================================================
   SheetBoard — Landing interactions
   ================================================================ */
(function () {
  'use strict';

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Theme (light / dark) ---------- */
  const STORAGE_KEY = 'sb-theme';
  const html = document.documentElement;

  const getStoredTheme = () => {
    try { return localStorage.getItem(STORAGE_KEY); } catch (_) { return null; }
  };
  const storeTheme = (t) => {
    try { localStorage.setItem(STORAGE_KEY, t); } catch (_) {}
  };

  const systemPref = () =>
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark' : 'light';

  const applyTheme = (t) => {
    html.setAttribute('data-theme', t);
    const toggle = $('#themeToggle');
    if (toggle) toggle.setAttribute('aria-pressed', t === 'dark');
  };

  applyTheme(getStoredTheme() || systemPref());

  const themeToggle = $('#themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      storeTheme(next);
    });
  }

  /* ---------- Preloader ---------- */
  const preloader = $('#preloader');
  const hidePreloader = () => preloader && preloader.classList.add('is-hidden');
  if (document.readyState === 'complete') {
    setTimeout(hidePreloader, 400);
  } else {
    window.addEventListener('load', () => setTimeout(hidePreloader, 400), { once: true });
    setTimeout(hidePreloader, 2500);
  }

  /* ---------- Year ---------- */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Sticky nav shadow ---------- */
  const nav = $('#nav');
  const onScroll = () => {
    if (!nav) return;
    nav.classList.toggle('is-scrolled', window.scrollY > 8);

    const toTop = $('#toTop');
    if (toTop) toTop.classList.toggle('is-visible', window.scrollY > 400);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Mobile menu ---------- */
  const burger = $('#navBurger');
  const navLinks = $('#navLinks');
  const closeMenu = () => {
    if (!burger || !navLinks) return;
    navLinks.classList.remove('is-open');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  };
  if (burger && navLinks) {
    burger.addEventListener('click', () => {
      const open = navLinks.classList.toggle('is-open');
      burger.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    });
    navLinks.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') closeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
    // Auto-close when viewport grows past mobile breakpoint
    const mqMobile = window.matchMedia('(min-width: 901px)');
    const onMq = (e) => { if (e.matches) closeMenu(); };
    if (mqMobile.addEventListener) mqMobile.addEventListener('change', onMq);
    else if (mqMobile.addListener) mqMobile.addListener(onMq);
  }

  /* ---------- Scroll to top ---------- */
  const toTop = $('#toTop');
  if (toTop) {
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------- Reveal on scroll ---------- */
  const reveals = $$('.reveal');
  reveals.forEach(el => {
    const d = el.getAttribute('data-delay');
    if (d) el.style.setProperty('--delay', d);
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('is-visible'));
  }

  /* ---------- Animated counters ---------- */
  const counters = $$('[data-counter]');
  const runCounter = (el) => {
    const target = parseFloat(el.getAttribute('data-counter')) || 0;
    const duration = 1400;
    const start = performance.now();
    const fmt = (n) => Math.round(n).toLocaleString();

    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmt(target * eased);
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = fmt(target);
    };
    requestAnimationFrame(tick);
  };

  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          runCounter(entry.target);
          cio.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    counters.forEach(el => cio.observe(el));
  } else {
    counters.forEach(runCounter);
  }

  /* ---------- Demo tabs ---------- */
  const tabs = $$('.demo__tab');
  const panels = $$('.demo__panel');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const id = tab.getAttribute('data-tab');
      tabs.forEach(t => t.classList.toggle('is-active', t === tab));
      panels.forEach(p => p.classList.toggle('is-active', p.getAttribute('data-panel') === id));

      const active = panels.find(p => p.classList.contains('is-active'));
      if (active) {
        active.querySelectorAll('[data-counter]').forEach((el) => {
          el.textContent = '0';
          runCounter(el);
        });
      }
    });
  });

  /* ---------- Smooth anchor scroll (offset for sticky nav) ---------- */
  const navHeight = () => (nav ? nav.offsetHeight : 72);
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (!href || href === '#' || href.length < 2) return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - navHeight() - 10;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });

  /* ---------- Auth redirect (Login / Signup CTAs) ---------- */
  const AUTH_URL = 'http://localhost/sheetdemo/admin/index.php';
  $$('[data-auth-redirect]').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      window.location.href = AUTH_URL;
    });
  });

  /* ---------- Subtle tilt on hero mockup ---------- */
  const preview = $('.hero__preview');
  const mockup = preview ? preview.querySelector('.mockup') : null;
  if (mockup && window.matchMedia('(hover: hover)').matches) {
    let raf = null;
    preview.addEventListener('mousemove', (e) => {
      const r = preview.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width  - 0.5;
      const y = (e.clientY - r.top)  / r.height - 0.5;
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        mockup.style.transform = `rotateY(${x * -8}deg) rotateX(${y * 6}deg) translateZ(0)`;
      });
    });
    preview.addEventListener('mouseleave', () => {
      mockup.style.transform = '';
    });
  }
})();
